# Opens Awqat in Safari on a simulated iPhone and takes pictures. $1 = this version, $2 = the version before.
set -e
S=/tmp/iph; mkdir -p $S /tmp/pics; cp -R "$1" $S/new; cp -R "$2" $S/old
for v in new old; do cat > $S/$v/seed.html <<'H'
<meta charset="utf-8"><script>
const q = new URLSearchParams(location.search); localStorage.clear();
const d = { onboarded: true, reading: q.get('r') || 'both', snaps: [{ id: 'a', label: 'Board', date: 1797750000000, times: [] }] };
for (const k in d) if (k !== 'snaps') localStorage.setItem('awqat:' + k, JSON.stringify(d[k]));
location.replace('./?' + Date.now() + '#/' + q.get('p'));
</script>
H
done
(cd $S && python3 -u -m http.server 8002 >/tmp/server.log 2>&1 &)
(cd $S/old && python3 -m http.server 8003 >/dev/null 2>&1 &)  # its own address, so the two never share storage
ID=$(xcrun simctl list devices available -j | python3 -c "import json,sys;d=json.load(sys.stdin)['devices'];a=[x for k in sorted(d,reverse=True) if 'iOS' in k for x in d[k] if 'iPhone' in x['name']];p=[x for x in a if x['name']=='iPhone 17 Pro'] or a;print(p[0]['udid'],file=sys.stdout);print(p[0]['name'],file=sys.stderr)")
xcrun simctl boot $ID; xcrun simctl bootstatus $ID -b >/dev/null
# Opens a page and waits until something shows. A blank page after a minute fails the run.
go() {
  for i in 1 2 3 4; do xcrun simctl openurl $ID "$2" && break; sleep 15; done
  s=$SECONDS; n=0
  while :; do
    sleep 3; xcrun simctl io $ID screenshot /tmp/pics/$1.png >/dev/null 2>&1
    if [ $(stat -f %z /tmp/pics/$1.png) -gt 200000 ]; then n=$((n+1)); [ $n = 3 ] && break; fi
    [ $((SECONDS-s)) -gt 70 ] && { echo "BLANK $1"; tail -20 /tmp/server.log; exit 1; }
  done
  echo "SHOWN $1 after $((SECONDS-s-6)) s or less"
}
N=http://localhost:8002/new/seed.html; O=http://localhost:8003/seed.html
go warm "$N?p=duas&r=ar"
go old-hadith "$O?p=hadith"
go new-surah-both "$N?p=surah/67&r=both"; go new-surah-ar "$N?p=surah/67&r=ar"; go new-surah-en "$N?p=surah/67&r=en"
go new-duas "$N?p=duas&r=ar"; go new-hadith "$N?p=hadith&r=ar"
echo "--- what the phone asked for, with times"; grep -v "data/\|icons/" /tmp/server.log | tail -60
ls -la /tmp/pics
cd /tmp/pics; for f in *.png; do sips -s format jpeg -s formatOptions 70 --resampleWidth 900 $f --out ${f%.png}.jpg >/dev/null; echo "PHOTO ${f%.png} $(base64 -i ${f%.png}.jpg | tr -d '\n')"; done
