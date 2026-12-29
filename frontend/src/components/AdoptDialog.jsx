import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from './Modal';
import Button from './Button';
import Field from './Field';
import MoneyInput from './MoneyInput';
import { isNegativeMoney } from './moneyInputUtils';
import { useToast } from './Toast';
import { catalogApi } from '../api/catalog';
import { errorMessage } from '../api/client';
import { formatPercent, formatVnd } from '../utils/format';
import { displayName, hasVi } from '../utils/displayText';

/**
 * Hộp xác nhận giá trước khi chọn bán (#51, F.10). Giá gợi ý của CJ thường cao bất thường
 * (vd 86,38 USD so với giá nguồn 5,99 USD) nên không lưu thẳng: điền sẵn để người dùng tự chốt,
 * kèm giá nguồn và biên tạm tính để thấy ngay khi giá thấp hơn giá nguồn.
 * item: phần tử #49 hoặc #50. Thành công → mở tab Nguồn hàng để chọn giá vốn (cost vẫn null, V2.5 dòng 9).
 * V2.11 dòng 5: #51 tạo sản phẩm với name = nameVi nếu có (không có thì name gốc), description = descriptionVi nếu có.
 */
export default function AdoptDialog({ item, onClose, onAlreadyAdopted }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setPrice(item ? String(Math.round(Number(item.suggestedPrice))) : '');
    setFieldError('');
    setFormError('');
  }, [item]);

  if (!item) return null;
  const name = displayName(item);
  const viName = hasVi(item);
  const viDesc = hasVi(item, 'description');
  const value = Number(price);
  const cost = Number(item.sourceCost);
  const profit = value > 0 ? value - cost : null;
  const margin = value > 0 ? (profit * 100) / value : null;

  const submit = async (e) => {
    e.preventDefault();
    if (isNegativeMoney(price)) { setFieldError(''); return; }
    if (!(value > 0)) { setFieldError('Giá bán phải lớn hơn 0'); return; }
    setBusy(true);
    setFormError('');
    try {
      const product = await catalogApi.adopt(item.id, value);
      toast('Đã thêm vào sản phẩm của bạn, kèm nguồn hàng. Hãy chọn giá vốn.', 'success');
      navigate(`/products/${product.id}`); // vào bước đầu tiên chưa xong (hàng từ kho đã có nguồn + giá vốn)
    } catch (err) {
      if (err.status === 400 && err.fieldMap().price) setFieldError(err.fieldMap().price);
      else {
        setFormError(errorMessage(err));
        if (err.status === 409) onAlreadyAdopted?.();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title="Chọn bán sản phẩm" onClose={onClose} width={520}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Hủy</Button>
        <Button type="submit" form="adopt-form" loading={busy}>Thêm vào sản phẩm của tôi</Button>
      </>}>
      <form id="adopt-form" className="form" onSubmit={submit} noValidate>
        <p className="strong adopt-name">{name}</p>
        {viName && item.name && <p className="muted small adopt-orig">Tên gốc CJ: <span lang="en">{item.name}</span></p>}
        {formError && <div className="alert alert-red" role="alert">{formError}</div>}
        <Field id="adopt-price" label="Giá bán của bạn" required error={fieldError}
          hint={`Điền sẵn giá bán lẻ gợi ý (${formatVnd(item.suggestedPrice)}). Giá này thường cao hơn giá trên sàn, hãy so với đối thủ trước khi chốt.`}>
          <MoneyInput id="adopt-price" value={price} autoFocus
            onChange={(v) => { setPrice(v); setFieldError(''); }} />
        </Field>
        <dl className="adopt-sum">
          <div><dt>Giá nguồn tham khảo</dt><dd>{formatVnd(item.sourceCost)}</dd></div>
          <div><dt>Chênh lệch / sản phẩm</dt><dd className={profit == null ? '' : profit > 0 ? 'text-green' : 'text-red'}>{profit == null ? '—' : formatVnd(profit)}</dd></div>
          <div><dt>Biên tạm tính</dt><dd className={margin == null ? '' : margin > 0 ? 'text-green' : 'text-red'}>{formatPercent(margin)}</dd></div>
        </dl>
        {profit != null && profit <= 0 && <p className="text-red small" role="status">Giá bán đang thấp hơn hoặc bằng giá nguồn.</p>}
        <p className="muted small">{viName || viDesc
          ? <>Hệ thống tạo sản phẩm với {viName ? 'tên tiếng Việt ở trên' : 'tên ở trên'}, danh mục và {viDesc ? 'mô tả tiếng Việt' : 'mô tả gốc tiếng Anh (kho chưa có bản dịch)'} từ kho,
            và tự gắn nhà cung cấp nguồn “CJ Dropshipping” (nguồn dữ liệu của kho).</>
          : 'Hệ thống tạo sản phẩm với tên, danh mục, mô tả từ kho và tự gắn nhà cung cấp nguồn “CJ Dropshipping” (nguồn dữ liệu của kho).'}{' '}
          Biên tạm tính chưa gồm phí sàn và vận chuyển; giá vốn bạn tự chọn ở tab Nguồn hàng.</p>
      </form>
    </Modal>
  );
}
