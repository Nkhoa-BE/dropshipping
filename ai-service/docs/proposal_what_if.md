# Đề xuất: endpoint tính thử giá bán `POST /research/what-if`

Người đề xuất: Duy (AI Service). Người quyết định: Khoa (Contract).
Trạng thái phía AI Service: đã làm xong và đã kiểm thử. Endpoint đã chạy, dùng cùng khóa `X-Internal-Api-Key`. Backend chưa gọi thì không ảnh hưởng gì. Các endpoint cũ không đổi.

**Quyết định 04/12/2026 (Khoa): HOÃN, đưa vào hướng phát triển.** Không phải vì chất lượng mà vì ba lý do:
1. Không kịp trước khóa chức năng tuần 13: phía Backend còn Contract (1 Internal API, 1 API công khai), DTO, kiểm tra đầu vào, service, test, Postman; Frontend còn form nhập chi phí, bảng và biểu đồ; báo cáo phải sửa Bảng 3.2 (40 chức năng, 13 nhóm), Use Case, sơ đồ, ảnh Chương 4.
2. Điểm có thể mâu thuẫn với lãi/lỗ: P chỉ tính theo giá vốn, nên có mức giá đang lỗ (`isLoss: true`) mà điểm vẫn trung bình (ví dụ giá 250.000 lỗ 20.000 nhưng điểm 32,59). Sửa gọn phải đổi công thức C.1, kéo theo điểm Kho, Contract và báo cáo.
3. Trùng phần đã có: Cố vấn tài chính trên Trang chủ đã cho người bán thấy lãi/lỗ thật của từng sản phẩm, kèm việc nên làm.

Muốn làm tiếp sau này: trừ phí vào P (hoặc tách điểm khỏi lãi/lỗ) trước, rồi mới đưa endpoint này vào Contract.

## Mục đích
Người dùng nhập giá vốn, phí ship, phí sàn, chi phí quảng cáo và vài mức giá bán muốn thử. Hệ thống trả về tiền lãi mỗi đơn ở từng mức giá, giá hòa vốn, mức chi quảng cáo tối đa trước khi lỗ, và điểm Research mới. Người dùng nhờ đó quyết định được giá bán trước khi đăng sản phẩm.

## Request
```json
{
  "productId": 15,
  "name": "Nhẫn bạc đính đá",
  "description": "Nhẫn bạc thời trang",
  "category": null,
  "referenceId": null,
  "cost": 180000,
  "shippingFee": 25000,
  "platformFeePercent": 10,
  "adCostPerOrder": 40000,
  "otherCostPerOrder": 0,
  "prices": [250000, 300000, 350000, 400000]
}
```
| Trường | Bắt buộc | Quy tắc |
|---|---|---|
| `productId`, `name`, `description`, `category`, `referenceId` | như `/research/score` | Kiểm giống hệt `/research/score`, kể cả chặn sản phẩm cấm |
| `cost` | có | Giá vốn mỗi sản phẩm, số >= 0 |
| `shippingFee`, `adCostPerOrder`, `otherCostPerOrder` | không | Số >= 0, thiếu hoặc `null` là 0. Đơn vị giống giá bán |
| `platformFeePercent` | không | Phí sàn và phí thanh toán, tính theo % giá bán, 0 <= x < 100. Thiếu là 0. **AI Service không đặt sẵn mức phí của sàn**, vì phí thay đổi theo thời gian và theo loại cửa hàng |
| `prices` | có | 1 đến 10 mức giá bán, mỗi mức > 0, giữ nguyên thứ tự khi trả về |

## Response 200
```json
{
  "productId": 15,
  "breakEvenPrice": 272222,
  "scenarios": [
    {"price": 250000, "platformFee": 25000, "totalCostPerOrder": 270000, "profitPerOrder": -20000, "profitMargin": -0.08,
     "maxAdCostPerOrder": 20000, "breakEvenRoas": 12.5, "isLoss": true, "overallScore": 32.59},
    {"price": 350000, "platformFee": 35000, "totalCostPerOrder": 280000, "profitPerOrder": 70000, "profitMargin": 0.2,
     "maxAdCostPerOrder": 110000, "breakEvenRoas": 3.18, "isLoss": false, "overallScore": 34.65}
  ]
}
```
| Trường | Cách tính |
|---|---|
| `breakEvenPrice` | (giá vốn + ship + chi phí khác + quảng cáo) / (1 − phí sàn %), làm tròn tới đồng |
| `platformFee` | giá bán × phí sàn % |
| `totalCostPerOrder` | giá vốn + ship + chi phí khác + quảng cáo + phí sàn |
| `profitPerOrder` | giá bán − tổng chi phí (âm là lỗ) |
| `profitMargin` | lãi / giá bán, 3 chữ số lẻ, có thể âm |
| `maxAdCostPerOrder` | chi quảng cáo tối đa cho mỗi đơn trước khi lỗ; nhỏ nhất là 0 |
| `breakEvenRoas` | giá bán / `maxAdCostPerOrder`: doanh thu cần có trên mỗi đồng quảng cáo để hòa vốn. Bằng `null` khi lỗ ngay cả lúc chưa chạy quảng cáo |
| `isLoss` | `profitPerOrder < 0` |
| `overallScore` | **Đúng bằng** điểm `/research/score` với cùng giá bán và giá vốn (đã kiểm thử) |

Lỗi: 422 `INVALID_INPUT` khi đầu vào sai, 422 `PRODUCT_PROHIBITED` khi là sản phẩm cấm, 401 khi sai khóa. Giống `/research/score`.
Thời gian: khoảng 0,02–0,1 giây cho 10 mức giá, không gọi Gemini.

## Một điểm cần Khoa biết
`overallScore` dùng công thức C.1, trong đó phần lợi nhuận P chỉ tính theo **giá vốn**, không trừ ship, phí sàn hay quảng cáo. Vì vậy một mức giá có thể bị `isLoss: true` mà điểm vẫn ở mức trung bình. Ở ví dụ trên, giá 250.000 lỗ 20.000 nhưng điểm vẫn là 32,59. Giao diện nên làm nổi bật `isLoss` và `profitPerOrder` hơn điểm. Nếu muốn P tính theo lãi ròng thì phải đổi công thức C.1. Việc này nhóm cần bàn, AI Service chưa đổi.

## Việc phía Backend nếu đồng ý
1. Thêm endpoint này vào Contract (Internal API) và một API công khai để Frontend gọi.
2. Giao diện: form nhập chi phí và các mức giá; bảng hoặc biểu đồ lãi theo giá; đánh dấu các mức lỗ; hiển thị giá hòa vốn.
3. Có thể lưu lại lần tính gần nhất để người dùng xem lại. AI Service không lưu gì.
