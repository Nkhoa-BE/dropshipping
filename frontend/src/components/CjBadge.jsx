import Badge from './Badge';

/** Nhãn cho sản phẩm tạo từ kho (#51): referenceId khác null. Sản phẩm tự nhập không hiện gì. */
export default function CjBadge({ referenceId }) {
  if (!referenceId) return null;
  return <Badge tone="blue" title="Sản phẩm được chọn từ Kho sản phẩm (dữ liệu CJ Dropshipping)">Từ kho CJ</Badge>;
}
