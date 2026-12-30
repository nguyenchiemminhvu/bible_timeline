import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync('public/data/vietnamese_traditional_version/vietnamese_traditional_version.json', 'utf8').replace(/\u00D0/g, '\u0110'));
const get = (b, c, v) => d.books[b - 1].chapters[c - 1]?.verses.find(x => x.verse === v)?.text ?? '(none)';
const picks = [
  ['Gen 21:31 Beersheba', 1, 21, 31], ['Gen 26:33', 1, 26, 33], ['Gen 39:1 Potiphar', 1, 39, 1], ['Gen 39:20', 1, 39, 20],
  ['Gen 25:26 Jacob/Esau', 1, 25, 26], ['Gen 25:30 Edom', 1, 25, 30], ['Gen 24:15 Rebekah', 1, 24, 15],
  ['1 Kings 20:1 Benhadad', 11, 20, 1], ['1 Kings 16:28? Omri', 11, 16, 23], ['1 Kings 17:1 Elijah', 11, 17, 1],
  ['2 Kings 18:13 Sennacherib', 12, 18, 13], ['2 Kings 15:1 Azariah', 12, 15, 1], ['2 Kings 8:25 Ahaziah', 12, 8, 25], ['2 Kings 8:26', 12, 8, 26],
  ['2 Chron 22:2 Ahaziah', 14, 22, 2], ['2 Chron 26:1 Uzziah', 14, 26, 1], ['2 Chron 27:1 Jotham', 14, 27, 1],
  ['Ruth 2:1 Boaz', 8, 2, 1], ['Judges 3:9 Othniel', 7, 3, 9], ['Judges 4:4 Deborah', 7, 4, 4], ['Judges 6:11 Gideon', 7, 6, 11],
  ['Judges 10:1 Tola', 7, 10, 1], ['Judges 10:3 Jair', 7, 10, 3], ['Judges 11:1 Jephthah', 7, 11, 1], ['Judges 13:24 Samson', 7, 13, 24],
  ['1 Sam 1:20 Samuel', 9, 1, 20], ['1 Sam 9:17 Saul', 9, 9, 17], ['1 Sam 16:13 David', 9, 16, 13],
  ['Acts 8:27 Ethiopian', 44, 8, 27], ['Acts 26:1 Agrippa', 44, 26, 1], ['Acts 28:1 Malta', 44, 28, 1], ['Acts 25:1 Festus', 44, 25, 1],
  ['Acts 18:2 Aquila', 44, 18, 2], ['Acts 19:1 Apollos', 44, 19, 1], ['Acts 13:1 Barnabas', 44, 13, 1],
  ['Daniel 5:1 Belshazzar', 27, 5, 1], ['Daniel 3:12 Shadrach', 27, 3, 12], ['Daniel 4:1', 27, 4, 1],
  ['John 5:2 Bethesda', 43, 5, 2], ['John 11:1 Lazarus', 43, 11, 1], ['John 6:1 Tiberias', 43, 6, 1], ['Matt 2:1 Herod', 40, 2, 1],
  ['Ezra 1:1 Cyrus', 15, 1, 1], ['Ezra 4:7 Artaxerxes', 15, 4, 7], ['Ezra 5:3 Tatnai', 15, 5, 3], ['Ezra 7:1 Ezra', 15, 7, 1],
  ['Neh 2:1 Artaxerxes', 16, 2, 1], ['Neh 2:10 Sanballat', 16, 2, 10], ['Esther 1:1 Ahasuerus', 17, 1, 1], ['Esther 2:7 Mordecai', 17, 2, 7],
  ['Ezek 1:3 Chebar', 26, 1, 3], ['Ezek 1:1', 26, 1, 1], ['Jer 52:12 Nebuzaradan', 24, 52, 12], ['Jer 1:1', 24, 1, 1],
  ['Isa 1:1 Isaiah', 23, 1, 1], ['Isa 7:1 Ahaz', 23, 7, 1], ['Isa 36:1 Hezekiah', 23, 36, 1], ['Isa 38:1', 23, 38, 1],
  ['Jonah 1:1', 32, 1, 1], ['Micah 1:1', 33, 1, 1], ['Hosea 1:1', 28, 1, 1], ['Amos 1:1', 30, 1, 1],
  ['Joel 1:1', 29, 1, 1], ['Obadiah 1', 31, 1, 1], ['Nahum 1:1', 34, 1, 1], ['Hab 1:1', 35, 1, 1], ['Zeph 1:1', 36, 1, 1], ['Haggai 1:1', 37, 1, 1],
  ['Zech 1:1', 38, 1, 1], ['Malachi 1:1', 39, 1, 1], ['Matt 27:2 Pilate', 40, 27, 2], ['Luke 3:1', 42, 3, 1],
  ['2 Cor 1:1', 47, 1, 1], ['Gal 1:1', 48, 1, 1], ['Eph 1:1', 49, 1, 1], ['Phil 1:1', 50, 1, 1], ['Col 1:1', 51, 1, 1], ['1 Thess 1:1', 52, 1, 1],
  ['Rev 1:9 Patmos', 66, 1, 9], ['Titus 1:1', 56, 1, 1], ['Philemon 1:1', 57, 1, 1], ['James 1:1', 59, 1, 1], ['1 Pet 1:1', 60, 1, 1],
];
for (const [label, b, c, v] of picks) console.log(label.padEnd(30), '|', get(b, c, v).slice(0, 140));
