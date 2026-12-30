import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync('public/data/vietnamese_traditional_version/vietnamese_traditional_version.json', 'utf8').replace(/\u00D0/g, '\u0110'));
const get = (b, c, v) => d.books[b - 1].chapters[c - 1]?.verses.find(x => x.verse === v)?.text ?? '(none)';
const picks = [
  ['Judges 12:8 Ibzan', 7, 12, 8], ['Judges 12:11 Elon', 7, 12, 11], ['Judges 12:13 Abdon', 7, 12, 13],
  ['Acts 13:14 Pisidian Antioch', 44, 13, 14], ['Lev 25:10 jubilee', 3, 25, 10], ['Exod 19:1 Sinai', 2, 19, 1], ['Exod 19:11 Sinai', 2, 19, 11],
  ['1 Kings 17:9 Zarephath', 11, 17, 9], ['1 Kings 17:10', 11, 17, 10], ['1 Sam 28:7 Endor', 9, 28, 7], ['1 Sam 7:5 Mizpeh', 9, 7, 5], ['1 Sam 7:6 Mizpeh', 9, 7, 6],
  ['1 Sam 23:1 Keilah', 9, 23, 1], ['2 Sam 3:6 Abner', 10, 3, 6], ['2 Sam 2:8 Ishbosheth', 10, 2, 8], ['2 Sam 11:3 Bathsheba', 10, 11, 3],
  ['Judges 4:2 Jabin', 7, 4, 2], ['Judges 3:12 Eglon', 7, 3, 12], ['Judges 3:15 Ehud', 7, 3, 15], ['Judges 16:4 Delilah', 7, 16, 4],
  ['Gen 14:1 Amraphel', 1, 14, 1], ['Gen 17:5 Abraham', 1, 17, 5], ['Gen 12:1 Abram', 1, 12, 1], ['Gen 35:10 Israel', 1, 35, 10],
  ['Num 27:1 Zelophehad', 4, 27, 1], ['Gen 22:2 Moriah', 1, 22, 2], ['Gen 6:9 Noah', 1, 6, 9], ['Gen 4:1 Eve', 1, 4, 1],
  ['2 Kings 24:6 Jehoiakim', 12, 24, 6], ['2 Kings 24:8 Jehoiachin', 12, 24, 8], ['2 Kings 24:17 Mattaniah', 12, 24, 17], ['2 Kings 24:18 Zedekiah', 12, 24, 18],
  ['2 Kings 25:1 Nebuchadnezzar', 12, 25, 1], ['2 Chron 36:5 Jehoiakim', 14, 36, 5], ['2 Kings 15:32 Jotham', 12, 15, 32], ['2 Kings 16:1 Ahaz', 12, 16, 1],
  ['2 Kings 18:1 Hezekiah', 12, 18, 1], ['2 Kings 21:1 Manasseh', 12, 21, 1], ['2 Kings 22:1 Josiah', 12, 22, 1], ['1 Kings 15:9 Asa', 11, 15, 9], ['1 Kings 15:25 Nadab', 11, 15, 25],
  ['1 Kings 16:6 Baasha', 11, 16, 6], ['1 Kings 16:8 Elah', 11, 16, 8], ['1 Kings 16:15 Zimri', 11, 16, 15], ['1 Kings 16:23 Omri', 11, 16, 23], ['1 Kings 16:29 Ahab', 11, 16, 29],
  ['1 Kings 14:21 Rehoboam', 11, 14, 21], ['1 Kings 14:20 Jeroboam', 11, 14, 20], ['1 Kings 22:51 Ahaziah', 11, 22, 51], ['2 Kings 1:2 Baalzebub', 12, 1, 2], ['2 Kings 3:1 Jehoram', 12, 3, 1],
  ['2 Kings 11:1 Athaliah', 12, 11, 1], ['2 Kings 12:1 Joash', 12, 12, 1], ['2 Kings 13:1 Jehoahaz', 12, 13, 1], ['2 Kings 14:1 Amaziah', 12, 14, 1], ['2 Kings 15:8 Zechariah', 12, 15, 8], ['2 Kings 17:1 Hoshea', 12, 17, 1],
];
for (const [label, b, c, v] of picks) console.log(label.padEnd(34), '|', get(b, c, v).slice(0, 130));
