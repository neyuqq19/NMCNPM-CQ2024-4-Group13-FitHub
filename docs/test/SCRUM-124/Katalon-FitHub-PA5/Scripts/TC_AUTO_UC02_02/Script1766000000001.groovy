// TC_AUTO_UC02_02 — UC02 — Đăng nhập sai mật khẩu bị từ chối (dùng tài khoản không tồn tại để không cộng dồn lần sai, chạy lại bao nhiêu lần cũng được)
import com.kms.katalon.core.testobject.ConditionType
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
