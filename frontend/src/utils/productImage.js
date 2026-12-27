// Ảnh sản phẩm người bán tự thêm (Contract V2.16, A.4).

export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';
export const MAX_FILE_BYTES = 15 * 1024 * 1024; // file gốc; ảnh gửi lên đã thu nhỏ nên nhẹ hơn nhiều
const MAX_SIDE = 800;

/** Lỗi của file người dùng chọn, '' nếu dùng được. */
export function fileError(file) {
  if (!IMAGE_ACCEPT.split(',').includes(file?.type)) return 'Chỉ nhận ảnh JPG, PNG hoặc WebP';
  if (file.size > MAX_FILE_BYTES) return 'Ảnh quá lớn, chọn ảnh dưới 15 MB';
  return '';
}

/** Kích thước sau khi thu nhỏ cho cạnh dài ≤ max, giữ tỷ lệ, không phóng to. */
export function fitSize(width, height, max = MAX_SIDE) {
  const k = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/**
 * Ảnh hiển thị của một sản phẩm: ảnh người bán tự thêm (đường dẫn của Backend) trước, rồi ảnh CJ theo referenceId.
 * images: map referenceId → imageUrl từ useCatalogImages().
 */
export function productImageUrl(product, images, baseUrl) {
  if (product?.imageUrl) return product.imageUrl.startsWith('/') ? baseUrl + product.imageUrl : product.imageUrl;
  return (product?.referenceId && images?.[product.referenceId]) || null;
}

/** Thu nhỏ ảnh ngay trên trình duyệt rồi trả data URL JPEG (nền trắng thay phần trong suốt). */
export async function readImage(file) {
  const err = fileError(file);
  if (err) throw new Error(err);
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); // ảnh chụp điện thoại không bị xoay ngang
  } catch {
    throw new Error('Không đọc được ảnh này, hãy chọn ảnh khác');
  }
  const { width, height } = fitSize(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}
