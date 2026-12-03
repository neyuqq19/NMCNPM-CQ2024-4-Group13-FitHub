import type {
  EquipmentLookupDto,
  IncidentImageDto,
  IncidentPageDto,
  ReportedIncidentDto,
  ReportIncidentRequest,
  SupplementIncidentRequest,
} from "@fithub/contracts";
import type { ImagePickerAsset } from "expo-image-picker";
import { mobileRequest, MobileApiError } from "./api";

export interface IncidentConnection {
  baseUrl: string;
  token: string;
}
const root = "/api/incidents";
export function lookupEquipment(
  c: IncidentConnection,
  field: "code" | "qrPayload",
  value: string,
) {
  return mobileRequest<EquipmentLookupDto>(
    c.baseUrl,
    root + "/equipment-lookup?" + field + "=" + encodeURIComponent(value),
    {},
    c.token,
  );
}
export function myIncidents(
  c: IncidentConnection,
  page: number,
  openForEquipment?: string,
) {
  const filter = openForEquipment
    ? "&status=OPEN&equipmentId=" + encodeURIComponent(openForEquipment)
    : "";
  return mobileRequest<IncidentPageDto>(
    c.baseUrl,
    root + "?page=" + page + "&pageSize=10" + filter,
    {},
    c.token,
  );
}
export function incidentDetail(c: IncidentConnection, id: string) {
  return mobileRequest<ReportedIncidentDto>(
    c.baseUrl,
    root + "/" + encodeURIComponent(id),
    {},
    c.token,
  );
}
export function saveReport(c: IncidentConnection, body: ReportIncidentRequest) {
  return mobileRequest<ReportedIncidentDto>(
    c.baseUrl,
    root,
    { method: "POST", body: JSON.stringify(body) },
    c.token,
  );
}
export function saveSupplement(
  c: IncidentConnection,
  id: string,
  body: SupplementIncidentRequest,
) {
  return mobileRequest<ReportedIncidentDto>(
    c.baseUrl,
    root + "/" + encodeURIComponent(id) + "/supplements",
    { method: "POST", body: JSON.stringify(body) },
    c.token,
  );
}

export function incidentError(error: unknown) {
  if (error instanceof MobileApiError) {
    if (error.body.code === "EQUIPMENT_NOT_FOUND")
      return "Không tìm thấy thiết bị. Kiểm tra mã trên tem rồi thử lại.";
    if (error.status === 429)
      return "Bạn đã đạt giới hạn gửi trong một giờ. Vui lòng thử lại sau.";
  }
  return error instanceof Error
    ? error.message
    : "Không thể hoàn tất yêu cầu. Vui lòng thử lại.";
}

export async function uploadImage(
  c: IncidentConnection,
  asset: ImagePickerAsset,
  progress: (percent: number) => void,
) {
  const blob = asset.file ?? (await (await fetch(asset.uri)).blob());
  const mime = (asset.mimeType || blob.type || "").toLowerCase();
  if (!["image/jpeg", "image/png", "image/webp"].includes(mime))
    throw new Error("Hãy chọn ảnh JPEG, PNG hoặc WebP.");
  if (blob.size > 5 * 1024 * 1024)
    throw new Error("Ảnh vượt quá 5 MiB. Hãy chọn ảnh nhỏ hơn.");
  return new Promise<IncidentImageDto>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", c.baseUrl.trim().replace(/\/+$/, "") + root + "/uploads");
    xhr.timeout = 45000;
    xhr.setRequestHeader("Authorization", "Bearer " + c.token);
    xhr.setRequestHeader("Content-Type", mime);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.round((100 * e.loaded) / e.total));
    };
    xhr.onerror = xhr.ontimeout = () =>
      reject(new Error("Tải ảnh thất bại. Kiểm tra kết nối và thử lại."));
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(body);
        else
          reject(
            new MobileApiError(xhr.status, {
              ...body,
              message: body.message || "Tải ảnh thất bại.",
            }),
          );
      } catch {
        reject(new Error("Máy chủ không trả về thông tin ảnh."));
      }
    };
    xhr.send(blob);
  });
}
