// TC_AUTO_UC17_01 — UC17 — Xem báo cáo vận hành với khoảng ngày hợp lệ
import com.kms.katalon.core.testobject.ConditionType
import com.kms.katalon.core.testobject.TestObject
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI
import internal.GlobalVariable as GlobalVariable

// Mật khẩu demo: lấy từ Profile; nếu Profile để trống thì lấy biến môi trường QA_PASSWORD (không ghi cứng trong script)
def readQaPassword = {
    String v = GlobalVariable.ADMIN_PASSWORD ?: System.getenv('QA_PASSWORD')
    if (!v) {
        def m = (['reg', 'query', 'HKCU\\Environment', '/v', 'QA_PASSWORD'].execute().text =~ /REG_SZ\s+(\S.*)/)
        v = m.find() ? m.group(1).trim() : ''
    }
    return v
}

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

// Mở trang đăng nhập và đăng nhập Admin
WebUI.openBrowser('')
WebUI.maximizeWindow()
WebUI.navigateToUrl(GlobalVariable.BASE_URL + '/#/login')
WebUI.waitForElementVisible(inputIdentifier, 15)
WebUI.setText(inputIdentifier, GlobalVariable.ADMIN_EMAIL)
WebUI.setText(inputPassword, readQaPassword())
WebUI.click(btnLogin)
WebUI.waitForElementVisible(btnLogout, 15)

// Mở menu Báo cáo vận hành
WebUI.click(linkReport)
WebUI.waitForElementVisible(titleReport, 15)
WebUI.waitForElementVisible(btnApply, 15)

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

// Dọn: đăng xuất
WebUI.click(btnLogout)
WebUI.waitForElementVisible(inputIdentifier, 10)
WebUI.closeBrowser()
