import fs from 'node:fs';
const raw = fs.readFileSync('public/data/vietnamese_traditional_version/vietnamese_traditional_version.json', 'utf8').replace(/\u00D0/g, '\u0110');
const prefixes = ['Sêm','Sem','Bê-e','Bô-','Giê-hô-ram','Giô-ram','A-ha-xi','A-hi-xi','A-hi-gia','A-bết','A-bết-nê','A-tra','A-ta','Ca-ri','Ít-ca','Ích-ca','Áp-bô','A-bô-lô','Ê-ti','Ma-đơ','Ma-đi','Man-đơ','A-ríp','Bát-mốt','Bát-mô','Sên-na','Sen-na','Tia','Ghi-đê','Gi-đê','Ghi-đi','Bô-át','Bô-a','Bên-ha-đát','Bên-ha','A-xa-ri-a','Cô-bar','Kê-ba','Rết-sa','Rếch-sa','Bết-đa','Bết-sai-đa','Bết-sa-đa','Ốt-ni','Tô-la','Íp-xan','Ba-đờ','Ba-đê','Cô-nê','Cọt-nây','Ma-ri Ma-đơ','Đa-ri-út','Đa-ri','Hê-rốt','Hê-rốt A','Phi-lát','Bết-lê-hem','Na-xa-rét','Na-xa','Ca-bê-na-um','Cáp-ba-na-um','Giô-na-than','Giô-đanh','Nê-bu-cát','Nê-bu-cát-nết-sa','Sa-đơ-rắc','Mê-sác','A-bết-nê-gô','Ê-xê-chi-ên','Ê-sai','Giê-rê-mi','Ê-xơ-ra','Nê-hê-mi','A-suê-ru','A-suê','Mạc-đô','Vả-thi','Vas-thi','Bết-sai-đa','Bết-sa-đa','Bết-đa-ni','Bết-sa-ni','Xa-cha-ri','Xa-cha-ri-a','Xô-rô-ba-bên','Bê-sai','Ba-rúc','Ba-rích','Cọt-nây','Cô-nê-li','Sê-sa','Sê-sa-rê','Sê-da-rê','Sê-ra','Sô-đôm','Gô-mô-rơ','Gô-mô','A-bi-mê-léc','A-bi-mê','Bê-e-sê-ba','Bê-ê-sê-ba','Bê-sê-ba','Bê-e-sê','Bê-ê-sê'];
const counts = new Map();
const re = /[A-ZĐÀ-Ỹ][a-zà-ỹđ]+(?:[ -][A-ZĐÀ-Ỹ]?[a-zà-ỹđ]+)*/g;
for (const p of prefixes) {
  const rx = new RegExp(p + '[\\p{L}-]*', 'gu');
  const found = new Map();
  for (const m of raw.matchAll(rx)) found.set(m[0], (found.get(m[0]) || 0) + 1);
  const top = [...found.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k}(${v})`);
  console.log(p.padEnd(18), '=>', top.join(', ') || '—');
}
