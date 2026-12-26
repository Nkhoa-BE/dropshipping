import { useState } from 'react';
import CategoryThumb from './CategoryThumb';

/**
 * Ảnh nhỏ của sản phẩm người dùng: sản phẩm chọn từ kho (có referenceId và có ảnh CJ) hiện ảnh thật;
 * sản phẩm tự nhập hoặc ảnh lỗi thì hiện ô màu theo danh mục như trước.
 * images: map referenceId → imageUrl từ useCatalogImages().
 */
export default function ProductThumb({ product, images, size = 44 }) {
  const [failed, setFailed] = useState(false);
  const url = product?.referenceId ? images?.[product.referenceId] : null;
  if (url && !failed) {
    return <img className="thumb-img" src={url} alt="" width={size} height={size} loading="lazy" style={{ width: size, height: size }} onError={() => setFailed(true)} />;
  }
  return <CategoryThumb category={product?.category} name={product?.name} size={size} />;
}
