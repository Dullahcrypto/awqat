import AVFoundation
import PhotosUI
import SwiftUI

struct SnapView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var camera = Camera()
    @State private var picked: PhotosPickerItem?
    @State private var photo: UIImage?
    @State private var reading = false
    @State private var sweep = false
    private let ink = Color(0xF4EEDF)

    var body: some View {
        VStack(spacing: 18) {
            HStack(spacing: 14) {
                Button { dismiss() } label: {
                    Image(systemName: "chevron.left").font(.system(size: 17, weight: .semibold)).frame(width: 44, height: 44).overlay(Circle().stroke(Color(0x6A7282), lineWidth: 1.5))
                }
                .accessibilityLabel("Back")
                Text("Snap prayer time").font(.display(28)).accessibilityAddTraits(.isHeader)
                Spacer(minLength: 0)
            }
            finder
            Text(message).font(.words(16)).foregroundStyle(Color(0xD5D0C4)).multilineTextAlignment(.center)
            HStack {
                PhotosPicker(selection: $picked, matching: .images) { Text("My photos").frame(minWidth: 90, minHeight: 48, alignment: .leading) }
                Spacer()
                Button { Task { if let shot = await camera.take() { await read(shot) } } } label: {
                    Circle().fill(Palette.glow).frame(width: 60).padding(9).overlay(Circle().stroke(ink, lineWidth: 4))
                }
                .accessibilityLabel("Take the photo").disabled(!camera.ready).opacity(camera.ready ? 1 : 0.35)
                Spacer()
                Button { model.photo = nil; model.path.append(.check(model.state.board ?? Board())) } label: { Text("Type them").frame(minWidth: 90, minHeight: 48, alignment: .trailing) }
            }
            .font(.words(16, .medium)).disabled(reading)
        }
        .padding(.horizontal, 20).padding(.top, 8).padding(.bottom, 16)
        .foregroundStyle(ink)
        .background(Color(0x10151C).ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
        .preferredColorScheme(.dark)
        .task { await camera.start() }
        .onDisappear { camera.stop() }
        .onChange(of: picked) { _, item in
            Task {
                if let data = try? await item?.loadTransferable(type: Data.self), let image = UIImage(data: data) { await read(image) }
                picked = nil
            }
        }
    }

    private var message: String {
        if reading { return "Reading the times" }
        switch camera.status {
        case .denied: return "Awqat can’t use the camera. Allow it in Settings, or choose a photo."
        case .missing: return "There’s no camera here. Choose a photo instead."
        default: return "Fit the whole board inside the corners"
        }
    }

    private var finder: some View {
        GeometryReader { g in
            ZStack {
                Color(0x232A35)
                if let photo { Image(uiImage: photo).resizable().scaledToFill().frame(width: g.size.width, height: g.size.height) } else { CameraPicture(session: camera.session) }
                Corners().stroke(Palette.glow, style: StrokeStyle(lineWidth: 4, lineCap: .round, lineJoin: .round)).padding(24)
                if reading {
                    Capsule().fill(Palette.glow).frame(height: 3).padding(.horizontal, 34).offset(y: still ? 0 : (sweep ? 1 : -1) * (g.size.height / 2 - 50))
                        .onAppear { if !still { withAnimation(.easeInOut(duration: 1.4).repeatForever()) { sweep = true } } }
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 28))
        }
    }

    private func read(_ image: UIImage) async {
        photo = image
        reading = true
        let board = await BoardReader.read(image)
        reading = false
        sweep = false
        photo = nil
        model.photo = image
        // A second photo shows only what's different. The first one gets a full check.
        model.path.append(model.state.board != nil && !board.iqama.isEmpty ? .changed(board) : .check(board))
    }
}

private struct Corners: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        let n: CGFloat = 32
        for (x, y, dx, dy) in [(r.minX, r.minY, n, n), (r.maxX, r.minY, -n, n), (r.minX, r.maxY, n, -n), (r.maxX, r.maxY, -n, -n)] {
            p.move(to: CGPoint(x: x + dx, y: y))
            p.addLine(to: CGPoint(x: x, y: y))
            p.addLine(to: CGPoint(x: x, y: y + dy))
        }
        return p
    }
}

@MainActor @Observable
final class Camera: NSObject, AVCapturePhotoCaptureDelegate {
    enum Status { case starting, ready, denied, missing }
    var status = Status.starting
    var ready: Bool { status == .ready }
    @ObservationIgnored nonisolated(unsafe) let session = AVCaptureSession()
    @ObservationIgnored private let output = AVCapturePhotoOutput()
    @ObservationIgnored private var waiting: CheckedContinuation<UIImage?, Never>?

    func start() async {
        guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) else { status = .missing; return }
        guard await AVCaptureDevice.requestAccess(for: .video) else { status = .denied; return }
        if session.inputs.isEmpty {
            guard let input = try? AVCaptureDeviceInput(device: device), session.canAddInput(input), session.canAddOutput(output) else { status = .missing; return }
            session.beginConfiguration()
            session.sessionPreset = .photo
            session.addInput(input)
            session.addOutput(output)
            session.commitConfiguration()
        }
        let session = session
        await Task.detached { session.startRunning() }.value
        status = .ready
    }
    func stop() {
        let session = session
        Task.detached { session.stopRunning() }
    }
    func take() async -> UIImage? {
        guard ready, waiting == nil else { return nil }
        return await withCheckedContinuation { waiting = $0; output.capturePhoto(with: AVCapturePhotoSettings(), delegate: self) }
    }
    nonisolated func photoOutput(_ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto, error: Error?) {
        let data = photo.fileDataRepresentation()
        Task { @MainActor in
            waiting?.resume(returning: data.flatMap(UIImage.init(data:)))
            waiting = nil
        }
    }
}

private struct CameraPicture: UIViewRepresentable {
    var session: AVCaptureSession
    final class Picture: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
    }
    func makeUIView(context: Context) -> Picture {
        let view = Picture()
        let layer = view.layer as! AVCaptureVideoPreviewLayer
        layer.session = session
        layer.videoGravity = .resizeAspectFill
        return view
    }
    func updateUIView(_ view: Picture, context: Context) {}
}
