import { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  CalendarCheck,
  CalendarDays,
  ContactRound,
  LayoutGrid,
  Users,
  ReceiptText,
  Menu,
  X,
  ScanLine,
  ChevronLeft,
  ChevronRight,
  Package,
  Dumbbell,
  ChartNoAxesColumn,
} from "lucide-react";
import { Brand, Notice, PageHeading } from "./components";
import { AdminIncidentAlerts } from "./components/AdminIncidentAlerts";
import { AdminLogin } from "./pages/AdminLogin";
import { TrainerSchedule } from "./pages/TrainerSchedule";
import { PtBookingsPage } from "./pages/PtBookings";
import { TrainerDetail, TrainerList } from "./pages/Trainers";
import { Dashboard } from "./pages/Dashboard";
import { OperationsReport } from "./pages/OperationsReport";

import { CheckInPage } from "./pages/CheckIn";
import { MemberList, MemberDetail, MemberForm } from "./pages/Members";
import { PackagesPage } from "./pages/Packages";
import { IncidentInbox } from "./pages/IncidentInbox";
import { EquipmentsPage, EquipmentDetailPage } from "./pages/Equipments";
import {
  PackagePage,
  PaymentPage,
  SuccessPage,
  HistoryPage,
} from "./pages/Payments";

import type {
  CurrentUser,
  PaymentDetailDto,
  PaymentPageDto,
} from "@fithub/contracts";
import { apiService, ApiError, fetchFromApi } from "./services/api.service";
function Shell({
  onLogout,
  user,
}: {
  onLogout: () => void;
  user: CurrentUser;
}) {
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("fithub_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  function toggleSidebar() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("fithub_sidebar_collapsed", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  const location = useLocation();
  const canViewReport =
    user.role === "ADMIN" && !!user.capabilities?.includes("REPORTS_VIEW");
  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
    document
      .querySelector<HTMLHeadingElement>("h1")
      ?.focus({ preventScroll: true });
  }, [location.pathname]);
  useEffect(() => {
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") setMenu(false);
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const initials = user.displayName
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((word) => word[0])
    .join("");
  const roleLabel =
    user.role === "TRAINER" ? "Huấn luyện viên" : "Quản trị hệ thống";
  return (
    <div className={`app-shell ${collapsed ? "is-collapsed" : ""}`}>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        Đến nội dung chính
      </a>
      <header className="topbar">
        <div className="topbar-brand">
          <button
            className="icon-button menu-button"
            aria-label={menu ? "Đóng menu" : "Mở menu"}
            aria-expanded={menu}
            aria-controls="sidebar"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
          <div className="topbar-mobile-brand">
            <Brand />
          </div>
        </div>
        <div className="account">
          <span className="avatar" aria-hidden="true">
            {initials}
          </span>
          <div>
            <strong>{user.displayName}</strong>
            <small>{roleLabel}</small>
          </div>
        </div>
        {user.role === "ADMIN" && <AdminIncidentAlerts />}
        <button className="button logout" onClick={onLogout}>
          Đăng xuất
        </button>
      </header>
      {menu && (
        <button
          className="menu-scrim"
          aria-label="Đóng menu điều hướng"
          onClick={() => setMenu(false)}
        />
      )}
      <aside
        id="sidebar"
        className={`sidebar ${menu ? "is-open" : ""} ${collapsed ? "is-collapsed" : ""}`}
      >
        <div className="sidebar-brand">
          <Brand collapsed={collapsed} />
        </div>
        <div className="sidebar-mobile-account">
          <span className="avatar" aria-hidden="true">
            {initials}
          </span>
          <div>
            <strong>{user.displayName}</strong>
            <small>{roleLabel}</small>
          </div>
        </div>
        <nav aria-label="Điều hướng chính" className="sidebar-nav">
          {user.role === "ADMIN" ? (
            <>
              {!collapsed && <p className="nav-label">ĐIỀU HƯỚNG QUẢN TRỊ</p>}
              <NavLink to="/" end title={collapsed ? "Tổng quan" : undefined}>
                <LayoutGrid size={22} />
                {!collapsed && <span>Tổng quan</span>}
              </NavLink>
              {canViewReport && <NavLink to="/reports/operations" title={collapsed ? "Báo cáo vận hành" : undefined}>
                <ChartNoAxesColumn size={22} />
                {!collapsed && <span>Báo cáo vận hành</span>}
              </NavLink>}
              {!collapsed && <p className="nav-label">NGHIỆP VỤ QUẦY LỄ TÂN</p>}
              <NavLink to="/members" title={collapsed ? "Hội viên" : undefined}>
                <Users size={22} />
                {!collapsed && <span>Hội viên</span>}
              </NavLink>

              <NavLink to="/packages" title={collapsed ? "Gói tập" : undefined}>
                <Package size={22} />
                {!collapsed && <span>Gói tập</span>}
              </NavLink>

              <NavLink
                to="/equipments"
                title={collapsed ? "Thiết bị" : undefined}
              >
                <Dumbbell size={22} />
                {!collapsed && <span>Thiết bị</span>}
              </NavLink>
              <NavLink
                to="/check-in"
                title={collapsed ? "Check-in" : undefined}
              >
                <ScanLine size={22} />
                {!collapsed && <span>Check-in</span>}
              </NavLink>
              <NavLink
                to="/history"
                title={collapsed ? "Giao dịch" : undefined}
              >
                <ReceiptText size={22} />
                {!collapsed && <span>Giao dịch</span>}
              </NavLink>
              <NavLink to="/trainers" end title="Huấn luyện viên">
                <ContactRound size={22} />
                {!collapsed && <span>Huấn luyện viên</span>}
              </NavLink>
            </>
          ) : (
            <>
              <NavLink to="/trainers/me" title="Hồ sơ chuyên môn">
                <ContactRound size={22} />
                {!collapsed && <span>Hồ sơ chuyên môn</span>}
              </NavLink>
            </>
          )}
          <NavLink to="/trainers/schedule" title="Lịch làm việc PT">
            <CalendarDays size={22} />
            {!collapsed && <span>Lịch làm việc PT</span>}
          </NavLink>
          <NavLink to="/pt-bookings" title="Lịch hẹn PT">
            <CalendarCheck size={22} />
            {!collapsed && <span>Lịch hẹn PT</span>}
          </NavLink>
        </nav>
        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-collapse-button"
            onClick={toggleSidebar}
            title={
              collapsed
                ? "Mở rộng thanh điều hướng"
                : "Thu gọn thanh điều hướng"
            }
            aria-label={
              collapsed
                ? "Mở rộng thanh điều hướng"
                : "Thu gọn thanh điều hướng"
            }
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            {!collapsed && <span>Thu gọn</span>}
          </button>
        </div>
      </aside>
      <main id="main-content" className="main-content" tabIndex={-1}>
        <Outlet />
      </main>
      <nav className="mobile-bottom-nav" aria-label="Điều hướng nhanh">
        {user.role === "TRAINER" ? (
          <>
            <NavLink to="/trainers/me">
              <ContactRound size={20} aria-hidden="true" />
              <span>Hồ sơ</span>
            </NavLink>
            <NavLink to="/trainers/schedule">
              <CalendarDays size={20} aria-hidden="true" />
              <span>Lịch làm</span>
            </NavLink>
            <NavLink to="/pt-bookings">
              <CalendarCheck size={20} aria-hidden="true" />
              <span>Lịch hẹn</span>
            </NavLink>
          </>
        ) : (
          <>
            <NavLink to="/" end>
              <LayoutGrid size={20} aria-hidden="true" />
              <span>Tổng quan</span>
            </NavLink>
            <NavLink to="/members">
              <Users size={20} aria-hidden="true" />
              <span>Hội viên</span>
            </NavLink>
            <NavLink to="/check-in">
              <ScanLine size={20} aria-hidden="true" />
              <span>Check-in</span>
            </NavLink>
            <NavLink to="/pt-bookings">
              <CalendarCheck size={20} aria-hidden="true" />
              <span>Lịch PT</span>
            </NavLink>
            <button
              type="button"
              aria-expanded={menu}
              aria-controls="sidebar"
              onClick={() => setMenu((prev) => !prev)}
            >
              {menu ? (
                <X size={20} aria-hidden="true" />
              ) : (
                <Menu size={20} aria-hidden="true" />
              )}
              <span>Thêm</span>
            </button>
          </>
        )}
      </nav>
    </div>
  );
}
function Home({ user }: { user: CurrentUser }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const windowParams = new URLSearchParams(window.location.search);
  const vnpCode =
    windowParams.get("vnp_ResponseCode") ||
    searchParams.get("vnp_ResponseCode");
  const vnpTxnRef =
    windowParams.get("vnp_TxnRef") || searchParams.get("vnp_TxnRef") || "";

  useEffect(() => {
    if (!vnpCode) return;
    const responseCode = vnpCode;
    let cancelled = false;
    function cleanSearchAndNavigate(to: string) {
      if (window.location.search) {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.hash}`,
        );
      }
      navigate(to, { replace: true });
    }
    async function resolveReturn() {
      let paymentId: string | null = null;
      try {
        paymentId = sessionStorage.getItem("fithub_pending_vnpay_payment_id");
      } catch {
        // ignore storage errors
      }
      if (!paymentId && vnpTxnRef) {
        const paymentCode = vnpTxnRef.replace(/A\d+$/, "");
        try {
          const list = await fetchFromApi<PaymentPageDto>(
            `/api/payments?q=${encodeURIComponent(paymentCode)}`,
          );
          paymentId =
            list.items.find((item) => item.code === paymentCode)?.id ?? null;
        } catch {
          // ignore lookup failure
        }
      }
      if (cancelled) return;
      try {
        sessionStorage.removeItem("fithub_pending_vnpay_payment_id");
      } catch {
        // ignore storage errors
      }
      if (!paymentId) {
        cleanSearchAndNavigate("/history");
        return;
      }
      if (responseCode === "00") {
        for (let i = 0; i < 4; i++) {
          try {
            const p = await fetchFromApi<PaymentDetailDto>(
              `/api/payments/${paymentId}`,
            );
            if (cancelled) return;
            if (p.status === "CONFIRMED") {
              cleanSearchAndNavigate(`/payments/${paymentId}/success`);
              return;
            }
          } catch {
            // ignore transient error
          }
          await new Promise((r) => setTimeout(r, 800));
        }
        if (!cancelled) {
          cleanSearchAndNavigate(`/payments/${paymentId}?vnpayReturn=00`);
        }
        return;
      }
      cleanSearchAndNavigate(
        `/payments/${paymentId}?vnpayCode=${encodeURIComponent(responseCode)}`,
      );
    }
    void resolveReturn();
    return () => {
      cancelled = true;
    };
  }, [vnpCode, vnpTxnRef, navigate]);

  if (vnpCode) {
    return (
      <section className="panel">
        <p role="status">Đang kiểm tra kết quả thanh toán VNPay…</p>
      </section>
    );
  }
  return <Dashboard user={user} />;
}
function NotFound() {
  return (
    <>
      <PageHeading title="Không tìm thấy trang" />
      <Notice error>Đường dẫn không còn tồn tại.</Notice>
      <Link className="button outline" to="/">
        Về trang chủ
      </Link>
    </>
  );
}
export function App() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const navigate = useNavigate();
  function clearSession() {
    sessionStorage.removeItem("fithub_token");
    setUser(null);
    navigate("/login");
  }
  async function check() {
    setChecking(true);
    setSessionError("");
    try {
      if (sessionStorage.getItem("fithub_token")) {
        const current = await apiService.me();
        if (current.role !== "ADMIN" && current.role !== "TRAINER") {
          clearSession();
        } else setUser(current);
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) clearSession();
      else
        setSessionError(
          e instanceof Error ? e.message : "Không thể kiểm tra phiên.",
        );
    } finally {
      setChecking(false);
    }
  }
  useEffect(() => {
    void check();
  }, []);
  useEffect(() => {
    window.addEventListener("fithub:session-expired", clearSession);
    return () =>
      window.removeEventListener("fithub:session-expired", clearSession);
  }, []);
  function login(current: CurrentUser) {
    setUser(current);
    navigate(current.role === "TRAINER" ? "/trainers/me" : "/members");
  }
  async function logout() {
    try {
      await apiService.logout();
      clearSession();
    } catch (e) {
      setSessionError(e instanceof Error ? e.message : "Không thể đăng xuất.");
    }
  }
  if (checking)
    return (
      <main className="login-page">
        <p role="status">Đang kiểm tra phiên…</p>
      </main>
    );
  if (sessionError)
    return (
      <main className="login-page">
        <section className="panel">
          <Notice error>{sessionError}</Notice>
          <button className="button primary" onClick={() => void check()}>
            Thử lại
          </button>
        </section>
      </main>
    );
  return (
    <>
      <Routes>
        <Route
          path="/login"
          element={
            user ? (
              <Navigate
                to={user.role === "TRAINER" ? "/trainers/me" : "/members"}
                replace
              />
            ) : (
              <AdminLogin onLogin={login} />
            )
          }
        />
        <Route
          element={
            user ? (
              <Shell onLogout={() => void logout()} user={user} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        >
          {user?.role === "TRAINER" ? (
            <>
              <Route index element={<Navigate to="/trainers/me" replace />} />
              <Route path="trainers/me" element={<TrainerDetail owner />} />
            </>
          ) : (
            <>
              <Route index element={<Home user={user!} />} />
              <Route path="check-in" element={<CheckInPage />} />
              <Route path="packages" element={<PackagesPage />} />
              <Route path="equipments" element={<EquipmentsPage />} />
              <Route path="equipments/incidents" element={<IncidentInbox />} />
              <Route path="equipments/:id" element={<EquipmentDetailPage />} />
              <Route path="members" element={<MemberList />} />
              <Route path="members/new" element={<MemberForm />} />
              <Route path="members/:id" element={<MemberDetail />} />
              <Route path="members/:id/edit" element={<MemberForm />} />
              <Route path="members/:id/package" element={<PackagePage />} />
              <Route path="members/:id/payment" element={<PackagePage />} />
              <Route path="payments/:paymentId" element={<PaymentPage />} />
              <Route
                path="payments/:paymentId/success"
                element={<SuccessPage />}
              />
              <Route path="history" element={<HistoryPage />} />
            </>
          )}
          <Route
            path="trainers/schedule"
            element={<TrainerSchedule owner={user?.role === "TRAINER"} />}
          />
          <Route
            path="pt-bookings"
            element={
              user ? (
                <PtBookingsPage role={user.role} />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route path="reports/operations" element={<OperationsReport user={user!} />} />
          <Route path="trainers" element={<TrainerList isAdmin={user?.role === "ADMIN"} />} />
          <Route path="trainers/:id" element={<TrainerDetail />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}
