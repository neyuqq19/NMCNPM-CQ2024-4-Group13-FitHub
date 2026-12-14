"""Sinh project Katalon Studio 'Katalon-FitHub-PA5' (4 ca UC02/UC17 + test suite) — mở bằng File > Open Project."""
import os
import shutil
import sys
import uuid

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(HERE, "..", "Katalon-FitHub-PA5")
NAME = "Katalon-FitHub-PA5"

HEAD = '''import com.kms.katalon.core.testobject.ConditionType
import com.kms.katalon.core.testobject.TestObject
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI
import internal.GlobalVariable as GlobalVariable

def css = { String name, String selector ->
    TestObject to = new TestObject(name)
    to.addProperty('css', ConditionType.EQUALS, selector)
    return to
}
def xpath = { String name, String selector ->
    TestObject to = new TestObject(name)
    to.addProperty('xpath', ConditionType.EQUALS, selector)
    return to
}

TestObject inputIdentifier = css('input_identifier', '#admin-identifier')
TestObject inputPassword   = css('input_password', '#admin-password')
TestObject btnLogin        = css('btn_login', 'button[type="submit"]')
TestObject btnLogout       = css('btn_logout', 'button.logout')
'''

LOGIN_ADMIN = '''
// Mở trang đăng nhập và đăng nhập Admin
WebUI.openBrowser('')
WebUI.maximizeWindow()
WebUI.navigateToUrl(GlobalVariable.BASE_URL + '/#/login')
WebUI.waitForElementVisible(inputIdentifier, 15)
WebUI.setText(inputIdentifier, GlobalVariable.ADMIN_EMAIL)
WebUI.setText(inputPassword, GlobalVariable.ADMIN_PASSWORD)
WebUI.click(btnLogin)
WebUI.waitForElementVisible(btnLogout, 15)
'''

REPORT_OBJS = '''
TestObject linkReport  = css('link_report', 'a[href="#/reports/operations"]')
TestObject inputFrom   = css('input_from', '.report-filters label:nth-of-type(1) input[type="date"]')
TestObject inputTo     = css('input_to', '.report-filters label:nth-of-type(2) input[type="date"]')
TestObject selectGroup = css('select_bucket', '.report-filters select')
TestObject btnApply    = xpath('btn_apply', "//section[contains(@class,'report-filters')]//button[normalize-space()='Áp dụng']")
TestObject rangeError  = css('report_range_error', '.report-filters .report-error')
TestObject titleReport = xpath('title_report', "//h1[normalize-space()='Báo cáo vận hành']")

// Ô ngày kiểu date của trình duyệt nhập theo định dạng vùng (dd/mm/yyyy...) nên đặt giá trị yyyy-mm-dd bằng JavaScript
def setDate = { TestObject field, String value ->
    def el = WebUI.findWebElement(field, 10)
    WebUI.executeJavaScript(
        "const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;" +
        "s.call(arguments[0], arguments[1]);" +
        "arguments[0].dispatchEvent(new Event('input', {bubbles: true}));" +
        "arguments[0].dispatchEvent(new Event('change', {bubbles: true}));",
        Arrays.asList(el, value))
}
'''

OPEN_REPORT = '''
// Mở menu Báo cáo vận hành
WebUI.click(linkReport)
WebUI.waitForElementVisible(titleReport, 15)
WebUI.waitForElementVisible(btnApply, 15)
'''

CLEANUP = '''
// Dọn: đăng xuất
WebUI.click(btnLogout)
WebUI.waitForElementVisible(inputIdentifier, 10)
WebUI.closeBrowser()
'''

CASES = [
    ("TC_AUTO_UC02_01", "UC02 — Đăng nhập Admin hợp lệ trên Web Admin", HEAD + LOGIN_ADMIN + '''
// Kiểm tra: vào khu quản trị, có nút Đăng xuất, tên Admin và menu Báo cáo vận hành
TestObject linkReport = css('link_report', 'a[href="#/reports/operations"]')
WebUI.verifyElementVisible(btnLogout)
WebUI.verifyTextPresent('Nguyễn Hữu Quyền', false)
WebUI.verifyElementPresent(linkReport, 10)
WebUI.verifyNotMatch(WebUI.getUrl(), '.*#/login.*', true)
WebUI.takeScreenshot()
''' + CLEANUP),
    ("TC_AUTO_UC02_02", "UC02 — Đăng nhập sai mật khẩu bị từ chối (dùng tài khoản không tồn tại để không cộng dồn lần sai, chạy lại bao nhiêu lần cũng được)", HEAD + '''
TestObject alertError = css('alert_login_error', '#login-error')

// Mở trang đăng nhập
WebUI.openBrowser('')
WebUI.maximizeWindow()
WebUI.navigateToUrl(GlobalVariable.BASE_URL + '/#/login')
WebUI.waitForElementVisible(inputIdentifier, 15)

// Nhập tài khoản không tồn tại và mật khẩu sai, bấm Đăng nhập
WebUI.setText(inputIdentifier, 'khongtontai.qa@example.com')
WebUI.setText(inputPassword, 'SaiMatKhau!123')
WebUI.click(btnLogin)

// Kiểm tra: hiện thông báo lỗi, vẫn ở trang đăng nhập, không vào khu quản trị
WebUI.waitForElementVisible(alertError, 15)
WebUI.verifyElementText(alertError, 'Thông tin đăng nhập hoặc mật khẩu không chính xác.')
WebUI.verifyMatch(WebUI.getUrl(), '.*#/login.*', true)
WebUI.verifyElementNotPresent(btnLogout, 3)
WebUI.takeScreenshot()
WebUI.closeBrowser()
'''),
    ("TC_AUTO_UC17_01", "UC17 — Xem báo cáo vận hành với khoảng ngày hợp lệ", HEAD + REPORT_OBJS + LOGIN_ADMIN + OPEN_REPORT + '''
// Chọn khoảng 01/12/2026 – 10/12/2026, nhóm theo Ngày, bấm Áp dụng
setDate(inputFrom, '2026-12-01')
setDate(inputTo, '2026-12-10')
WebUI.selectOptionByValue(selectGroup, 'DAY', false)
WebUI.click(btnApply)

// Kiểm tra: số liệu hiển thị, không có lỗi khoảng ngày
WebUI.waitForElementPresent(xpath('h2_period', "//h2[normalize-space()='Thu tiền và hoạt động theo kỳ']"), 15)
WebUI.verifyTextPresent('Đã thu', false)
WebUI.verifyTextPresent('Giờ cao điểm check-in', false)
WebUI.verifyElementNotPresent(rangeError, 3)
WebUI.verifyMatch(WebUI.getUrl(), '.*#/reports/operations.*', true)
WebUI.takeScreenshot()
''' + CLEANUP),
    ("TC_AUTO_UC17_02", "UC17 — Khoảng ngày ngược (Từ ngày > Đến ngày) bị báo lỗi", HEAD + REPORT_OBJS + LOGIN_ADMIN + OPEN_REPORT + '''
// Nhập Từ ngày 10/12/2026 lớn hơn Đến ngày 01/12/2026, bấm Áp dụng
setDate(inputFrom, '2026-12-10')
setDate(inputTo, '2026-12-01')
WebUI.click(btnApply)

// Kiểm tra: hiện lỗi validation, trang không sập (vẫn còn tiêu đề và bảng số liệu cũ)
WebUI.waitForElementVisible(rangeError, 10)
WebUI.verifyElementText(rangeError, 'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.')
WebUI.verifyElementVisible(titleReport)
WebUI.verifyTextPresent('Thu tiền và hoạt động theo kỳ', false)
WebUI.takeScreenshot()
''' + CLEANUP),
]


def w(rel, text):
    path = os.path.join(P, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


if os.path.exists(P) and "--force" not in sys.argv:
    sys.exit("Katalon-FitHub-PA5 da ton tai (co Reports). Chay lai voi --force neu muon tao lai tu dau.")
if os.path.exists(P):
    shutil.rmtree(P)
w(f"{NAME}.prj", f'''<?xml version="1.0" encoding="UTF-8"?>
<Project>
   <description>Kiểm thử tự động PA5 — FitHub Nhóm 13 (UC02, UC17)</description>
   <name>{NAME}</name>
   <tag></tag>
   <UUID>{uuid.uuid4()}</UUID>
   <migratedVersion>5.9.0</migratedVersion>
   <pageLoadTimeout>30</pageLoadTimeout>
   <sourceContent>
      <sourceDirs/>
   </sourceContent>
   <type>WEBUI</type>
</Project>
''')
w("Profiles/default.glbl", '''<?xml version="1.0" encoding="UTF-8"?>
<GlobalVariableEntities>
   <description></description>
   <name>default</name>
   <tag></tag>
   <defaultProfile>true</defaultProfile>
   <GlobalVariableEntity>
      <description>Địa chỉ Web Admin (dùng 127.0.0.1, không dùng localhost)</description>
      <initValue>'http://127.0.0.1:5173'</initValue>
      <name>BASE_URL</name>
   </GlobalVariableEntity>
   <GlobalVariableEntity>
      <description>Tài khoản Admin seed</description>
      <initValue>'admin@fithub.vn'</initValue>
      <name>ADMIN_EMAIL</name>
   </GlobalVariableEntity>
   <GlobalVariableEntity>
      <description>Mật khẩu demo của seed — nhập trong Katalon, không lưu vào repo</description>
      <initValue>''</initValue>
      <name>ADMIN_PASSWORD</name>
   </GlobalVariableEntity>
</GlobalVariableEntities>
''')
links = []
for i, (name, desc, script) in enumerate(CASES):
    guid = uuid.uuid4()
    w(f"Test Cases/{name}.tc", f'''<?xml version="1.0" encoding="UTF-8"?>
<TestCaseEntity>
   <description>{esc(desc)}</description>
   <name>{name}</name>
   <tag></tag>
   <comment></comment>
   <recordOption>OTHER</recordOption>
   <testCaseGuid>{guid}</testCaseGuid>
</TestCaseEntity>
''')
    w(f"Scripts/{name}/Script17660000000{i:02d}.groovy", f"// {name} — {desc}\n" + script)
    links.append(f'''   <testCaseLink>
      <guid>{uuid.uuid4()}</guid>
      <isReuseDriver>false</isReuseDriver>
      <isRun>true</isRun>
      <testCaseId>Test Cases/{name}</testCaseId>
      <usingDataBindingAtTestSuiteLevel>true</usingDataBindingAtTestSuiteLevel>
   </testCaseLink>''')
w("Test Suites/TS_PA5_FitHub_Web.ts", f'''<?xml version="1.0" encoding="UTF-8"?>
<TestSuiteEntity>
   <description>4 kịch bản Web: UC02 (đăng nhập đúng/sai), UC17 (báo cáo hợp lệ/khoảng ngày ngược)</description>
   <name>TS_PA5_FitHub_Web</name>
   <tag></tag>
   <isRerun>false</isRerun>
   <mailRecipient></mailRecipient>
   <numberOfRerun>0</numberOfRerun>
   <pageLoadTimeout>30</pageLoadTimeout>
   <pageLoadTimeoutDefault>true</pageLoadTimeoutDefault>
   <rerunFailedTestCasesOnly>false</rerunFailedTestCasesOnly>
   <rerunImmediately>false</rerunImmediately>
   <testSuiteGuid>{uuid.uuid4()}</testSuiteGuid>
{chr(10).join(links)}
</TestSuiteEntity>
''')
for d in ("Object Repository", "Keywords", "Include/scripts/groovy", "Data Files", "Checkpoints", "Test Listeners", "Reports", "settings/internal"):
    os.makedirs(os.path.join(P, d), exist_ok=True)
w("settings/internal/com.kms.katalon.execution.properties", "Execution.DefaultExecution=Edge Chromium\n")
w(".gitignore", "Reports/\nLibs/\nbin/\n.classpath\n.project\n.settings/\n")
print("Đã tạo", P)
for root, _, files in os.walk(P):
    for f in files:
        print(" ", os.path.relpath(os.path.join(root, f), P))
