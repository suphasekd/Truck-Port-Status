# ติดตั้ง Apps Script ของ YardTH

เว็บส่งรายงานเข้า Google Sheet ผ่าน Apps Script ตัวเดิม
ไฟล์ `Code.gs` ในโฟลเดอร์นี้คือสคริปต์ชุดใหม่
รองรับรายงานจากคนขับและจากข้อความที่เจ้าหน้าที่วาง
เก็บในชีตเดียวกัน และไม่มีรหัสผ่าน

แถวเก่าไม่ถูกลบ และไม่ถูกย้ายคอลัมน์
สคริปต์จะเติมคอลัมน์ที่ยังไม่มีต่อท้ายเท่านั้น: `details`, `source`, `raw`

## สิ่งที่เจ้าของต้องทำเอง

1. เปิดชีตเดิมที่เว็บใช้อยู่ แล้วไปที่ Extensions > Apps Script
2. เลือกไฟล์ `Code.gs` เดิม แล้วแทนที่ข้อความทั้งหมดด้วยเนื้อหาจาก `apps-script/Code.gs` ในรีโปนี้
   อย่าสร้างโปรเจกต์สคริปต์ใหม่ ถ้าไม่อยากได้ URL ใหม่
3. ตรวจชื่อชีต
   - รายงาน: ชีตชื่อ `Reports` หรือ `รายงาน` หรือชีตที่มีหัวคอลัมน์ `zone` และ `status`
   - ข้อมูลลาน/ท่า (ถ้ามี): ชีตชื่อ `Locations` หรือ `สถานที่`
   - ถ้าหัวคอลัมน์เป็นภาษาไทย สคริปต์รู้จัก `โซน` `สถานะ` `หมายเหตุ` `เวลา` `รายละเอียด`
4. กด Save แล้ว Deploy > Manage deployments
5. เลือก deployment เดิมที่เว็บใช้อยู่ แล้วกด Edit (ไอคอนดินสอ) > Version > New version > Deploy
   ทำแบบนี้ URL เดิมจะไม่เปลี่ยน และไม่ต้องแก้ไฟล์ HTML
6. ถ้าสร้าง deployment ใหม่ URL จะเปลี่ยน
   ต้องนำ URL ใหม่ไปแทนที่ `SHEETS_WEB_APP_URL` ในทุกไฟล์ HTML แล้วจึงจะเชื่อมชีตได้
   สิทธิ์ของเว็บแอปให้เป็น Execute as: Me และ Who has access: Anyone
7. ทดลองด้วยข้อความสั้นๆ คนละจุด อย่าใช้ข้อความจริงช่วงทดลองระบบถ้ายังไม่ต้องการให้ขึ้นหน้าสถานะ

จนยังไม่ได้ Deploy รุ่นนี้ เว็บยังส่งรายงานแบบเดิมได้
แต่คอลัมน์ `source` กับ `raw` และรายละเอียดเลนจะยังไม่ถูกเก็บกลับมาอ่าน
หน้าเว็บถูกเขียนให้แถวเก่าที่ไม่มีสองคอลัมน์นี้ยังแสดงได้ตามปกติ

## คอลัมน์ที่เก็บ

| คอลัมน์ | ความหมาย |
| --- | --- |
| id | รหัสรายงาน |
| t | เวลาเป็นมิลลิวินาที |
| category | `port` หรือ `icd` |
| zone | โซนท่า เช่น `B1` หรือรหัสลาน |
| facility | ชื่อที่แสดง |
| status | `clear` คล่องตัว, `busy` ปานกลาง, `jam` หนาแน่น, `unknown` ไม่ระบุ (เฉพาะเจ้าหน้าที่) |
| wait | เวลารอเป็นนาที หรือว่าง |
| note | ข้อความสั้น |
| details | JSON ของเลน เรือ เกท และ DG |
| source | `driver` หรือ `staff` แถวเก่าที่ไม่มีค่านี้ถือเป็นรายงานคนขับ |
| raw | ข้อความที่เจ้าหน้าที่วางทั้งก้อน |

สคริปต์ปฏิเสธรายงานที่สถานะไม่อยู่ในรายการ รหัสจุดผิดรูป เวลาห่างเกิน 30 วัน หรือรายละเอียดใหญ่เกินกำหนด
รายงานซ้ำรหัสเดิมจะไม่ถูกเขียนซ้ำ

เกณฑ์สี คล่องตัว / ปานกลาง / หนาแน่น อยู่ที่ `js/status-config.js` ไม่ได้อยู่ในสคริปต์นี้
แก้ `clearMax` และ `busyMax` ที่นั่นที่เดียว

---

# Install the YardTH Apps Script

The site posts reports to the existing Google Sheet through Apps Script.
`Code.gs` in this folder is the updated script. It accepts driver quick reports and staff pastes into the same sheet. There is no passphrase.

Old rows are left in place. Missing columns are appended, not inserted: `details`, `source`, `raw`.

## What the owner does by hand

1. Open the current spreadsheet and choose Extensions > Apps Script.
2. Replace the existing `Code.gs` contents with `apps-script/Code.gs` from this repo. Do not create a new script project if you want to keep the current URL.
3. Check sheet names.
   - Reports live on a sheet named `Reports` or `รายงาน`, or on the sheet whose header row contains `zone` and `status`.
   - Optional place data lives on `Locations` or `สถานที่`.
   - Thai headers `โซน`, `สถานะ`, `หมายเหตุ`, `เวลา`, and `รายละเอียด` are recognized.
4. Save, then Deploy > Manage deployments.
5. Edit the deployment the site already uses, choose New version, and Deploy. The web app URL stays the same, so the HTML files do not need a new URL.
6. A brand-new deployment gets a new URL. Paste that URL over `SHEETS_WEB_APP_URL` in every HTML file. Run the app as yourself and allow anyone to access it.
7. Try one short test report per path. Do not publish a real operational paste until you are ready for it to show on the status pages.

Until this version is deployed, the site still submits the original fields. `source`, `raw`, and the lane details will not round-trip from the sheet yet. Rows that predate those columns keep displaying as driver reports.
