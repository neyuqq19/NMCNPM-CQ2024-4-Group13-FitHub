import { ScheduleDialog } from "./TrainerSchedule";
import { AvailableSlots } from "./TrainerSchedule";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import type {
  CreateCertificationRequest,
  TrainerListResponse,
  TrainerProfileDto,
  UpdateTrainerProfileRequest,
} from "@fithub/contracts";
import { Badge, Notice, PageHeading } from "../components";
import { useResource } from "../hooks/useResource";
import { ApiError, fetchFromApi } from "../services/api.service";

import {
  TrainerDateField,
  trainerDateLabel,
} from "../components/TrainerDateField";
import "./TrainerProfile.css";

const section = "Huấn luyện viên";
const base = "/api/trainers";
const accountStatusLabel: Record<string, string> = {
  ACTIVE: "Đang hoạt động",
  PENDING_VERIFY: "Chờ xác minh",
  LOCKED: "Bị khóa",
  DEACTIVATED: "Ngừng sử dụng",
};

function Specialties({ values }: { values: string[] }) {
  return (
    <div className="trainer-tags">
      {values.map((value, i) => (
        <span className="badge" key={i}>
          {value}
        </span>
      ))}
    </div>
  );
}

export function TrainerList({ isAdmin = false }: { isAdmin?: boolean } = {}) {
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const { data, error, loading, reload } = useResource(query, () =>
    fetchFromApi<TrainerListResponse>(base + (query ? "?" + query : "")),
  );

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const key of ["q", "specialty"]) {
      const value = String(fields.get(key) || "").trim();
      if (value) params.set(key, value);
    }
    setQuery(params.toString());
  }

  return (
    <>
      <PageHeading
        section={section}
        title={section}
        action={
          isAdmin ? (
            <button
              className="button primary"
              onClick={() => setCreating(true)}
            >
              Tạo tài khoản PT
            </button>
          ) : undefined
        }
      />
      {creating && (
        <CreateTrainer
          close={() => setCreating(false)}
          saved={() => {
            setCreating(false);
            reload();
          }}
        />
      )}
      <section className="panel trainer-profile">
        <form className="search-bar" onSubmit={filter}>
          <label className="field">
            Tên huấn luyện viên
            <input name="q" type="search" placeholder="Nhập tên hoặc mã PT..." />
          </label>
          <label className="field">
            Chuyên môn
            <input name="specialty" type="search" placeholder="VD: Yoga, Strength..." />
          </label>
          <button className="button primary">Tìm kiếm</button>
        </form>
        {loading && <p role="status">Đang tải danh sách…</p>}
        {error && (
          <Notice error>
            {error}{" "}
            <button className="button outline" onClick={reload}>
              Thử lại
            </button>
          </Notice>
        )}
        {data &&
          (data.items.length ? (
            <div className="table-scroll">
              <table className="responsive-cards">
                <thead>
                  <tr>
                    <th>Huấn luyện viên</th>
                    <th>Liên hệ</th>
                    <th>Chuyên môn</th>
                    <th className="col-center">Kinh nghiệm</th>
                    <th className="col-center">Chứng chỉ</th>
                    <th className="col-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((t) => (
                    <tr key={t.id}>
                      <td data-label="Huấn luyện viên">
                        <Link
                          className="table-link"
                          to={`/trainers/${encodeURIComponent(t.id)}`}
                        >
                          {t.displayName}
                        </Link>
                        <br />
                        {t.trainerCode}
                      </td>
                      <td data-label="Liên hệ">
                        {t.email}
                        <br />
                        {t.phone}
                      </td>
                      <td data-label="Chuyên môn">
                        <Specialties values={t.specialties} />
                      </td>
                      <td data-label="Kinh nghiệm" className="col-center">
                        {t.experienceYears} năm
                      </td>
                      <td data-label="Chứng chỉ" className="col-center">
                        {t.certificationCount}
                      </td>
                      <td data-label="Trạng thái" className="col-center">
                        <Badge
                          tone={
                            t.accountStatus === "ACTIVE" ? "success" : "neutral"
                          }
                        >
                          {accountStatusLabel[t.accountStatus] ?? t.accountStatus}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>Không tìm thấy huấn luyện viên.</p>
          ))}
      </section>
    </>
  );
}

export function TrainerDetail({ owner = false }: { owner?: boolean }) {
  const { id } = useParams();
  const path = owner ? "me" : encodeURIComponent(id || "");
  const { data, error, loading, reload } = useResource(path, () =>
    fetchFromApi<TrainerProfileDto>(`${base}/${path}`),
  );
  return (
    <>
      <PageHeading
        section={section}
        title={
          owner
            ? "Hồ sơ chuyên môn"
            : data?.displayName || "Chi tiết huấn luyện viên"
        }
        back={owner ? undefined : "/trainers"}
        action={
          owner ? (
            <Link className="button outline" to="/trainers">
              Danh sách huấn luyện viên
            </Link>
          ) : undefined
        }
      />
      {loading && <p role="status">Đang tải hồ sơ…</p>}
      {error && (
        <Notice error>
          {error}{" "}
          <button className="button outline" onClick={reload}>
            Thử lại
          </button>
        </Notice>
      )}
      {data && (
        <TrainerProfileForm key={data.id} initial={data} owner={owner} />
      )}
      {data && <AvailableSlots trainerId={data.id} />}
    </>
  );
}

function TrainerAvatar({ url, name }: { url: string; name: string }) {
  const [failed, setFailed] = useState(false);
  let valid = false;
  try {
    valid = ["http:", "https:"].includes(new URL(url).protocol);
  } catch {
    // Show initials while the URL is empty or incomplete.
  }
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0])
    .join("");
  return (
    <div className="trainer-avatar-preview">
      {valid && !failed ? (
        <img
          className="trainer-avatar"
          src={url}
          alt={`Ảnh đại diện của ${name}`}
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          className="trainer-avatar trainer-initials"
          aria-label={`Ảnh mặc định của ${name}`}
          role="img"
        >
          {initials}
        </span>
      )}
      {url && (!valid || failed) && (
        <span className="field-error" role="status">
          {failed
            ? "Không tải được ảnh. Vui lòng kiểm tra đường dẫn."
            : "Đường dẫn ảnh phải dùng HTTP hoặc HTTPS."}
        </span>
      )}
    </div>
  );
}

function TrainerProfileForm({
  initial,
  owner,
}: {
  initial: TrainerProfileDto;
  owner: boolean;
}) {
  const [profile, setProfile] = useState(initial);
  const [specialties, setSpecialties] = useState(initial.specialties);
  const [avatar, setAvatar] = useState(initial.avatarUrl || "");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<
    TrainerProfileDto["certifications"][number] | undefined
  >();
  const [credential, setCredential] = useState("");
  const [latest, setLatest] = useState<TrainerProfileDto | null>(null);
  const [issuedAt, setIssuedAt] = useState("");
  const certNameInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editingId) certNameInput.current?.focus();
  }, [editingId]);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const disabled = busy;

  async function mutate(
    path: string,
    method: string,
    body:
      | UpdateTrainerProfileRequest
      | CreateCertificationRequest
      | { version: number },
    success: string,
  ) {
    if (disabled || conflict) return false;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const next = await fetchFromApi<TrainerProfileDto>(`${base}/me/${path}`, {
        method,
        body: JSON.stringify(body),
      });
      setProfile(next);
      setNotice(success);
      return true;
    } catch (e) {
      if (e instanceof ApiError) {
        setConflict(e.body.code === "VERSION_CONFLICT");
        setError(
          [e.message, ...Object.values(e.body.fieldErrors || {})].join(" "),
        );
      } else setError("Không thể lưu thay đổi.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function updateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const years = String(fields.get("experienceYears") || "").trim();
    if (!years) {
      setError("Vui lòng nhập số năm kinh nghiệm.");
      setNotice("");
      return;
    }
    void mutate(
      "profile",
      "PUT",
      {
        bio: String(fields.get("bio")).trim(),
        specialties: specialties.map((s) => s.trim()).filter(Boolean),
        experienceYears: Number(years),
        workStatus:
          fields.get("workStatus") === "ON_LEAVE" ? "ON_LEAVE" : "ACTIVE",
        avatarUrl: String(fields.get("avatarUrl")).trim() || null,
        version: profile.version,
      },
      "Đã lưu hồ sơ chuyên môn.",
    );
  }

  async function saveCertification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editingId && !profile.certifications.some((c) => c.id === editingId)) {
      setError(
        "Chứng chỉ đã bị xóa trên máy chủ. Bản nháp vẫn được giữ; sao chép nội dung trước khi hủy sửa.",
      );
      return;
    }
    const form = event.currentTarget;
    const fields = new FormData(form);
    const saved = await mutate(
      editing
        ? `certifications/${encodeURIComponent(editing.id)}`
        : "certifications",
      editing ? "PATCH" : "POST",
      {
        name: String(fields.get("name")).trim(),
        issuer: String(fields.get("issuer")).trim(),
        issuedAt,
        credentialUrl: String(fields.get("credentialUrl")).trim() || null,
        version: profile.version,
      },
      editing ? "Đã cập nhật chứng chỉ." : "Đã thêm chứng chỉ.",
    );
    if (saved) {
      form.reset();
      setEditingId(null);
      setEditing(undefined);
      setCredential("");
      setIssuedAt("");
    }
  }

  return (
    <>
      <section className="panel trainer-profile">
        <header className="trainer-identity">
          {!owner && (
            <TrainerAvatar
              url={profile.avatarUrl || ""}
              name={profile.displayName}
            />
          )}
          <div>
            <h2>{owner ? profile.displayName : profile.trainerCode}</h2>
            <p>
              {[owner && profile.trainerCode, profile.email, profile.phone]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </header>
        {owner ? (
          <form onSubmit={updateProfile} noValidate>
            <fieldset className="trainer-fields" disabled={disabled}>
              <label className="field">
                Giới thiệu bản thân
                <textarea
                  rows={4}
                  name="bio"
                  aria-describedby="trainer-bio-help"
                  defaultValue={initial.bio}
                />
              </label>
              <p id="trainer-bio-help" className="trainer-hint">
                Ví dụ: Tôi có 5 năm đồng hành cùng hội viên mới bắt đầu tập
                luyện.
              </p>
              <fieldset className="trainer-fields">
                <legend>Lĩnh vực chuyên môn</legend>
                <p className="trainer-hint">
                  Mỗi dòng một lĩnh vực, ví dụ Yoga hoặc Phục hồi chấn thương.
                </p>
                {specialties.map((s, i) => (
                  <div key={i} className="trainer-specialty">
                    <input
                      aria-label={`Chuyên môn ${i + 1}`}
                      placeholder="Ví dụ: Yoga"
                      value={s}
                      onChange={(e) =>
                        setSpecialties(
                          specialties.map((v, j) =>
                            j === i ? e.target.value : v,
                          ),
                        )
                      }
                    />
                    <button
                      type="button"
                      className="button outline"
                      aria-label={`Xóa chuyên môn ${i + 1}`}
                      onClick={() =>
                        setSpecialties(specialties.filter((_, j) => i !== j))
                      }
                    >
                      Xóa
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="button outline"
                  disabled={specialties.length >= 10}
                  onClick={() => setSpecialties([...specialties, ""])}
                >
                  Thêm chuyên môn
                </button>
              </fieldset>
              <div className="form-grid">
                <label className="field">
                  Trạng thái làm việc
                  <select name="workStatus" defaultValue={initial.workStatus}>
                    <option value="ACTIVE">Đang làm việc</option>
                    <option value="ON_LEAVE">Đang nghỉ phép</option>
                  </select>
                </label>
                <label className="field">
                  Số năm kinh nghiệm
                  <input
                    type="number"
                    name="experienceYears"
                    defaultValue={initial.experienceYears}
                  />
                </label>
              </div>
              <div className="trainer-photo-field">
                <TrainerAvatar
                  key={avatar.trim()}
                  url={avatar.trim()}
                  name={profile.displayName}
                />
                <label className="field">
                  Đường dẫn ảnh đại diện
                  <input
                    name="avatarUrl"
                    type="url"
                    placeholder="https://…"
                    value={avatar}
                    onChange={(event) => setAvatar(event.target.value)}
                  />
                </label>
              </div>
              <button className="button primary" disabled={conflict}>
                Lưu hồ sơ
              </button>
            </fieldset>
          </form>
        ) : (
          <>
            <h3>Giới thiệu bản thân</h3>
            <p className="trainer-bio">{profile.bio}</p>
            <h3>Lĩnh vực chuyên môn</h3>
            <Specialties values={profile.specialties} />
            <p>{profile.experienceYears} năm kinh nghiệm</p>
            {profile.workStatus === "ON_LEAVE" && <p>PT đang nghỉ phép.</p>}
          </>
        )}
      </section>
      {notice && <Notice>{notice}</Notice>}
      {error && (
        <Notice error>
          {error}{" "}
          {conflict && (
            <button
              className="button outline"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  setLatest(
                    await fetchFromApi<TrainerProfileDto>(`${base}/me`),
                  );
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Không tải được hồ sơ.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              Đối chiếu hồ sơ mới nhất (giữ bản nháp)
            </button>
          )}
        </Notice>
      )}
      {latest && (
        <section
          className="panel trainer-profile"
          aria-label="Đối chiếu phiên bản"
        >
          <h2>Hồ sơ mới nhất trên máy chủ · phiên bản {latest.version}</h2>
          <p>
            Bản nháp của bạn vẫn ở các ô nhập. Kiểm tra dữ liệu dưới đây trước
            khi tiếp tục lưu.
          </p>
          <dl>
            <dt>Giới thiệu</dt>
            <dd>{latest.bio}</dd>
            <dt>Chuyên môn</dt>
            <dd>{latest.specialties.join(", ")}</dd>
            <dt>Kinh nghiệm</dt>
            <dd>{latest.experienceYears}</dd>
            <dt>Trạng thái</dt>
            <dd>{latest.workStatus}</dd>
            <dt>Ảnh đại diện</dt>
            <dd>{latest.avatarUrl || "—"}</dd>
          </dl>
          <ul>
            {latest.certifications.map((c) => (
              <li key={c.id}>
                {c.name} · {c.issuer} · {c.issuedAt} · {c.credentialUrl || "—"}
              </li>
            ))}
          </ul>
          <button
            className="button primary"
            onClick={() => {
              setProfile(latest);
              setConflict(false);
              setLatest(null);
              setError("");
              setNotice(
                "Đã giữ bản nháp và cập nhật phiên bản. Kiểm tra rồi bấm lưu lại thao tác mong muốn.",
              );
            }}
          >
            Giữ bản nháp, dùng phiên bản mới để thử lưu lại
          </button>
        </section>
      )}
      <section className="panel trainer-profile">
        <h2>Chứng chỉ hành nghề</h2>
        {profile.certifications.length ? (
          <div className="table-scroll">
            <table className="responsive-cards">
              <thead>
                <tr>
                  <th>Tên chứng chỉ</th>
                  <th>Tổ chức cấp</th>
                  <th>Ngày cấp</th>
                  <th>Minh chứng</th>
                  {owner && <th>Thao tác</th>}
                </tr>
              </thead>
              <tbody>
                {profile.certifications.map((c) => (
                  <tr key={c.id}>
                    <td data-label="Tên chứng chỉ">{c.name}</td>
                    <td data-label="Tổ chức cấp">{c.issuer}</td>
                    <td data-label="Ngày cấp">
                      {trainerDateLabel(c.issuedAt.slice(0, 10))}
                    </td>
                    <td data-label="Minh chứng">
                      {c.credentialUrl &&
                      /^https?:\/\//i.test(c.credentialUrl) ? (
                        <a
                          href={c.credentialUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Xem minh chứng
                          <CredentialPreview
                            key={c.credentialUrl}
                            url={c.credentialUrl}
                          />
                        </a>
                      ) : (
                        c.credentialUrl || "—"
                      )}
                    </td>
                    {owner && (
                      <td data-label="Thao tác" className="cell-actions">
                        <div className="cert-actions">
                          <button
                            type="button"
                            className="button outline"
                            disabled={disabled}
                            aria-label={`Sửa chứng chỉ ${c.name}`}
                            onClick={() => {
                              if (editingId === c.id) {
                                certNameInput.current?.focus();
                                return;
                              }
                              setEditingId(c.id);
                              setEditing(c);
                              setCredential(c.credentialUrl || "");
                              setIssuedAt(c.issuedAt.slice(0, 10));
                            }}
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            className="button outline"
                            disabled={disabled}
                            aria-label={`Xóa chứng chỉ ${c.name}`}
                            onClick={async () => {
                              const removed = await mutate(
                                `certifications/${encodeURIComponent(c.id)}`,
                                "DELETE",
                                { version: profile.version },
                                "Đã xóa chứng chỉ.",
                              );
                              if (removed && editingId === c.id) {
                                setEditingId(null);
                                setIssuedAt("");
                              }
                            }}
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>Chưa có chứng chỉ.</p>
        )}
        {owner && (
          <form key={editingId ?? "new"} onSubmit={saveCertification}>
            <fieldset className="trainer-fields cert-form" disabled={disabled}>
              <legend>
                {editing ? `Sửa chứng chỉ · ${editing.name}` : "Thêm chứng chỉ"}
              </legend>
              <div className="form-grid">
                <label className="field">
                  Tên chứng chỉ
                  <input
                    required
                    name="name"
                    defaultValue={editing?.name}
                    ref={certNameInput}
                  />
                </label>
                <label className="field">
                  Tổ chức cấp
                  <input
                    required
                    name="issuer"
                    defaultValue={editing?.issuer}
                  />
                </label>
                <label className="field">
                  Ngày cấp
                  <TrainerDateField
                    required
                    name="issuedAt"
                    value={issuedAt}
                    onChange={setIssuedAt}
                  />
                </label>
                <label className="field">
                  Mã hoặc đường dẫn minh chứng
                  <input
                    name="credentialUrl"
                    value={credential}
                    onChange={(e) => setCredential(e.target.value)}
                  />
                </label>
              </div>
              <CredentialPreview key={credential} url={credential} />
              <div className="cert-actions">
                <button className="button primary" disabled={conflict}>
                  {editing ? "Lưu chứng chỉ" : "Thêm chứng chỉ"}
                </button>
                {editing && (
                  <button
                    type="button"
                    className="button outline"
                    onClick={() => {
                      setEditingId(null);
                      setEditing(undefined);
                      setCredential("");
                      setIssuedAt("");
                    }}
                  >
                    Hủy sửa
                  </button>
                )}
              </div>
            </fieldset>
          </form>
        )}
      </section>
    </>
  );
}

function CredentialPreview({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  if (!/^https?:\/\//i.test(url)) return null;
  return failed ? (
    <p role="status">
      Không thể xem trước ảnh minh chứng. Dùng đường dẫn để xem tài liệu.
    </p>
  ) : (
    <img
      className="trainer-credential-preview"
      src={url}
      alt="Ảnh minh chứng chứng chỉ"
      onError={() => setFailed(true)}
    />
  );
}

function CreateTrainer({
  close,
  saved,
}: {
  close: () => void;
  saved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await fetchFromApi(base, {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(fields)),
      });
      saved();
    } catch (e) {
      setError(
        e instanceof ApiError
          ? [e.message, ...Object.values(e.body.fieldErrors || {})].join(" ")
          : "Không thể tạo tài khoản PT.",
      );
      setBusy(false);
    }
  }
  return (
    <ScheduleDialog title="Tạo tài khoản PT" busy={busy} close={close}>
      <form onSubmit={submit}>
        <fieldset className="trainer-fields" disabled={busy}>
          <label className="field">
            Họ tên
            <input name="displayName" required maxLength={200} />
          </label>
          <label className="field">
            Email
            <input name="email" type="email" required maxLength={254} />
          </label>
          <label className="field">
            Số điện thoại
            <input name="phone" type="tel" pattern="0[0-9]{9}" />
          </label>
          <label className="field">
            Mật khẩu ban đầu
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
            />
          </label>
          <p>
            Mật khẩu cần có chữ và số. PT đăng nhập để hoàn thiện hồ sơ chuyên
            môn.
          </p>
          {error && <Notice error>{error}</Notice>}
          <button className="button primary">Tạo tài khoản</button>
        </fieldset>
      </form>
    </ScheduleDialog>
  );
}
