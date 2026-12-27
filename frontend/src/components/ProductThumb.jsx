import { useState } from 'react';
import CategoryThumb from './CategoryThumb';
import { BASE_URL } from '../api/client';
import { productImageUrl } from '../utils/productImage';

/**
 * Ảnh nhỏ của sản phẩm người dùng: ảnh người bán tự thêm (V2.16) hoặc ảnh CJ của sản phẩm chọn từ kho;
 * chưa có ảnh hoặc ảnh lỗi thì hiện ô màu theo danh mục.
 * images: map referenceId → imageUrl từ useCatalogImages().
 */
export default function ProductThumb({ product, images, size = 44 }) {
  const [failed, setFailed] = useState(null); // url bị lỗi: đổi ảnh khác thì thử lại
  const url = productImageUrl(product, images, BASE_URL);
  if (url && url !== failed) {
    return <img className="thumb-img" src={url} alt="" width={size} height={size} loading="lazy" style={{ width: size, height: size }} onError={() => setFailed(url)} />;
  }
  return <CategoryThumb category={product?.category} name={product?.name} size={size} />;
}
