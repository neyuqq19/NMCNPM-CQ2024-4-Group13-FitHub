"""Dữ liệu dùng chung cho 2 script dựng file Excel PA5 (SCRUM-117)."""
from copy import copy

ROOT = r"D:\Project\PA5-Kiem-thu"
CASES_FILE = ROOT + r"\PA5-FitHub-Test-Cases.xlsx"
REPORT_FILE = ROOT + r"\PA5-FitHub-Test-Report.xlsx"
INPUT = ROOT + r"\_input"

TESTER = "Nguyễn Trần Minh Trí"

# (mã, tên chức năng, mô tả, nhóm, số ca dự kiến)
UCS = [
    ("UC01", "Đăng ký tài khoản & xác thực OTP",
     "Hội viên tự đăng ký bằng email và mật khẩu, xác thực bằng OTP 6 chữ số (hạn 5 phút, gửi lại sau 60 giây, khóa 15 phút sau 5 lần nhập sai).",
     "PA4", "4"),
    ("UC02", "Đăng nhập & phân quyền",
     "Đăng nhập đa vai trò (Admin, PT, Hội viên) trên Web và Mobile; khóa tạm 15 phút sau 5 lần sai mật khẩu; mỗi tài khoản chỉ một phiên hoạt động.",
     "PA4", "4"),
    ("UC03", None, None, "PA4", "7"),  # lấy tên/mô tả từ file PA4
    ("UC04", "Quản lý hồ sơ hội viên",
     "Admin tạo, tra cứu, cập nhật hồ sơ hội viên (khóa lạc quan theo version) và ngừng sử dụng hồ sơ (xóa mềm, thu hồi phiên đăng nhập).",
     "PA4", "4"),
    ("UC05", None, None, "PA4", "8"),
    ("UC06", "Quản lý hồ sơ chuyên môn PT",
     "PT cập nhật giới thiệu, chuyên môn, số năm kinh nghiệm, chứng chỉ và trạng thái làm việc; chỉ chính chủ PT hoặc Admin được sửa.",
     "PA4", "4"),
    ("UC07", "Quản lý lịch làm việc của PT",
     "PT mở khung làm việc, hệ thống chia ca 60 phút + 15 phút đệm; báo bận hoặc xóa ca phải trước ít nhất 24 giờ và không áp dụng cho ca đã được đặt.",
     "PA4", "4"),
    ("UC08", None, None, "PA4", "9"),
    ("UC09", "Xác nhận hoàn thành buổi tập PT",
     "Xác nhận buổi tập PT 1-1 đã hoàn thành bằng mã QR động.",
     "PA5", "6"),
    ("UC10", "Quản lý thiết bị phòng tập",
     "Admin thêm, sửa thiết bị (mã bất biến EQ-<NHÓM>-<STT>, QR tĩnh), ghi nhận sự cố, hoàn tất bảo trì và ngưng sử dụng thiết bị.",
     "PA4", "4"),
    ("UC11", "Báo cáo sự cố thiết bị",
     "Người dùng quét mã QR tĩnh gắn trên máy để báo cáo sự cố thiết bị.",
     "PA5", "6"),
    ("UC12", "Tra cứu thư viện bài tập",
     "Tra cứu thư viện bài tập chuẩn hóa theo nhóm cơ, kèm video/GIF hướng dẫn.",
     "PA5", "5"),
    ("UC13", "Ghi nhật ký tập luyện",
     "Hội viên ghi buổi tập theo hiệp W/R/D/F; hệ thống tính volume, 1RM theo công thức Epley, kỷ lục cá nhân (PR) và có đồng hồ nghỉ.",
     "PA4", "4"),
    ("UC14", "Theo dõi chỉ số thể trạng",
     "Theo dõi chỉ số BMI/TDEE và bản đồ nhiệt phục hồi cơ bắp dựa trên nhật ký tập luyện.",
     "PA5", "5–6"),
    ("UC15", "Thanh toán gói tập",
     "Thu tiền tại quầy, thanh toán VNPay mô phỏng (chữ ký HMAC-SHA512), chống thu tiền hai lần và phát hành hóa đơn mô phỏng.",
     "PA4", "4"),
    ("UC16", "Nhận thông báo nhắc nhở",
     "Nhắc lịch PT trước 24 giờ/2 giờ, nhắc hạn gói trước 7/3 ngày và hộp thư thông báo trong ứng dụng.",
     "PA4", "4"),
    ("UC17", "Thống kê và báo cáo quản trị",
     "Báo cáo doanh thu, hiệu suất PT, tỷ lệ rời bỏ/giữ chân hội viên và giờ cao điểm.",
     "PA5", "5"),
    ("UC18", "Lộ trình tập luyện cá nhân hóa bằng AI",
     "Khởi tạo lộ trình tập luyện cá nhân hóa cho hội viên bằng AI.",
     "PA5", "5"),
    ("UC19", "Trợ lý ảo tư vấn tập luyện & dinh dưỡng",
     "Tư vấn tập luyện và dinh dưỡng qua trợ lý ảo AI (RAG).",
     "PA5", "5"),
]

STATUSES = ("Passed", "Failed", "Not Run")


def copy_style(src, dst):
    if src.has_style:
        dst.font = copy(src.font)
        dst.fill = copy(src.fill)
        dst.border = copy(src.border)
        dst.alignment = copy(src.alignment)
        dst.number_format = src.number_format
        dst.protection = copy(src.protection)
