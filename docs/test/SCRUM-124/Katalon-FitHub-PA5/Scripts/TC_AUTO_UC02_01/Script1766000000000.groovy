// TC_AUTO_UC02_01 — UC02 — Đăng nhập Admin hợp lệ trên Web Admin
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

// Mở trang đăng nhập và đăng nhập Admin
WebUI.openBrowser('')
WebUI.maximizeWindow()
WebUI.navigateToUrl(GlobalVariable.BASE_URL + '/#/login')
WebUI.waitForElementVisible(inputIdentifier, 15)
WebUI.setText(inputIdentifier, GlobalVariable.ADMIN_EMAIL)
WebUI.setText(inputPassword, readQaPassword())
WebUI.click(btnLogin)
WebUI.waitForElementVisible(btnLogout, 15)

// Kiểm tra: vào khu quản trị, có nút Đăng xuất, tên Admin và menu Báo cáo vận hành
TestObject linkReport = css('link_report', 'a[href="#/reports/operations"]')
WebUI.verifyElementVisible(btnLogout)
WebUI.verifyTextPresent('Nguyễn Hữu Quyền', false)
WebUI.verifyElementPresent(linkReport, 10)
WebUI.verifyNotMatch(WebUI.getUrl(), '.*#/login.*', true)
WebUI.takeScreenshot()

// Dọn: đăng xuất
WebUI.click(btnLogout)
WebUI.waitForElementVisible(inputIdentifier, 10)
WebUI.closeBrowser()
