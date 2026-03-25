// Step 4: Protect routes with middleware 
import { Request, Response, NextFunction } from "express";

/**
 * Middleware: requireLogin
 * -----------------------
 * หน้าที่: ป้องกัน (protect) route ที่ต้อง “ล็อกอินก่อน”
 *
 * หลักการ:
 * - ตอน login สำเร็จ เราจะเก็บค่า req.session.userId ไว้ใน session
 * - ทุกครั้งที่เข้าหน้า protected route (เช่น /todos, /add, /delete, /logout)
 *   จะเรียก middleware นี้ก่อน
 * - ถ้าไม่พบ userId ใน session แปลว่ายังไม่ได้ login
 *   -> redirect กลับไปหน้า login พร้อม query q=need-login เพื่อแสดงข้อความแจ้งเตือน
 * - ถ้า login แล้ว (มี userId) -> เรียก next() เพื่อไปทำงานต่อที่ route handler ถัดไป
 */
export function requireLogin(req: Request, res: Response, next: NextFunction) {
  // 1) ตรวจสอบว่ามี session userId หรือไม่
  //    ถ้าไม่มี: ยังไม่ได้ login หรือ session หมดอายุ/ถูกล้าง
  if (!req.session.userId) {
    // 2) redirect กลับหน้า / พร้อมบอกเหตุผลผ่าน query string
    //    ตัวอย่าง: ใน index.ejs จะเช็ค q === "need-login" แล้วแสดงข้อความ
    return res.redirect("/?q=need-login");
  }

  // 3) ถ้ามี userId: ผ่านการตรวจสอบแล้ว
  //    ต้องเรียก next() เพื่อให้ Express ไปทำ route handler ตัวถัดไป
  next();
}