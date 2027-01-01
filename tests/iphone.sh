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
(cd $S && python3 -m http.server 8002 >/dev/null 2>&1 &)
ID=$(xcrun simctl list devices available -j | python3 -c "import json,sys;d=json.load(sys.stdin)['devices'];a=[x for k in sorted(d,reverse=True) if 'iOS' in k for x in d[k] if 'iPhone' in x['name']];p=[x for x in a if x['name']=='iPhone 17 Pro'] or a;print(p[0]['udid'],file=sys.stdout);print(p[0]['name'],file=sys.stderr)")
xcrun simctl boot $ID; xcrun simctl bootstatus $ID -b >/dev/null
go() { for i in 1 2 3 4; do xcrun simctl openurl $ID "http://localhost:8002/$2" && break; sleep 15; done; sleep ${3:-7}; xcrun simctl io $ID screenshot /tmp/pics/$1.png >/dev/null 2>&1; }
go warm "new/seed.html?p=duas&r=ar" 25
go new-duas "new/seed.html?p=duas&r=ar"; go old-duas "old/seed.html?p=duas&r=ar"
go new-hadith "new/seed.html?p=hadith&r=ar" 10; go old-hadith "old/seed.html?p=hadith&r=ar" 10
go new-both "new/seed.html?p=duas&r=both"; go new-names "new/seed.html?p=names"; go old-names "old/seed.html?p=names"
go new-surah "new/seed.html?p=surah/67&r=ar" 10; go new-sirah "new/seed.html?p=sirah"
ls -la /tmp/pics
cd /tmp/pics; for f in *.png; do sips -s format jpeg -s formatOptions 70 --resampleWidth 900 $f --out ${f%.png}.jpg >/dev/null; echo "PHOTO ${f%.png} $(base64 -i ${f%.png}.jpg | tr -d '\n')"; done
