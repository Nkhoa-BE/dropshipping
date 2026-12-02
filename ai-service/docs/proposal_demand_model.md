# Kết quả thử: chuyển điểm D (nhu cầu thị trường) sang model do nhóm tự train

Người thực hiện: Duy (AI Service). Người quyết định: Khoa (Contract C.1).
Trạng thái phía AI Service: đã làm xong, đã kiểm thử, công tắc `DEMAND_SOURCE` có sẵn nhưng **để `"neighbors"` (cách cũ)**. Bật `"model"` hay không là quyết định của nhóm (xem "Điều rút ra"); chưa bật vì điểm đổi khá nhiều và Contract C.1 phải cập nhật khoảng D. Tài liệu này ghi lại số đo để báo cáo, và không cần Backend làm gì cho đến khi nhóm quyết định.

## Đã thử gì
Một model hồi quy (Ridge) học từ 956 sản phẩm CJ (831 ngành khác và 125 trang sức, đều ngoài bộ tham chiếu 140 sản phẩm) để đoán tốc độ niêm yết `log(1 + listedNum / tháng)` từ embedding của tên và mô tả. Khi bật công tắc, D lấy từ model; C, P, `similarProducts` không đổi.

## Số đo (kiểm tra chéo 5 phần, dự đoán chưa từng thấy; Spearman, lớn là tốt)
Nguồn: `data/eval/results/demand_model_comparison.json`.

| Nhóm hàng | Số sản phẩm | kNN trên 140 sản phẩm (đang chạy) | kNN trên dữ liệu train | Model (Ridge) |
|---|---|---|---|---|
| Ngành khác | 831 | 0,218 | 0,439 | 0,415 |
| **Trang sức** | 125 | 0,072 | **0,312** | 0,111 |

- Ngành khác: model **ngang** kNN cùng dữ liệu (chênh lệch chưa phân biệt được với ngẫu nhiên) và tốt hơn cách đang chạy.
- **Trang sức: model kém kNN cùng dữ liệu** (Spearman chênh −0,20, khoảng tin cậy 95% [−0,40; −0,02]) dù đã được học trên 125 sản phẩm trang sức. Model chỉ ngang cách đang chạy.
- Trên 140 sản phẩm tham chiếu (`data/eval/results/demand_source_impact.json`, 49 trang sức): model −0,05 so với kNN 0,24; chênh lệch chưa kết luận được (n nhỏ, khoảng tin cậy [−0,67; +0,15]). Trên 91 sản phẩm ngành khác: model 0,33 so với −0,08, khác biệt thật.
- Tin đăng gần giống hệt nhau hiếm (trang sức 0%, ngành khác 2% có độ giống ≥ 0,90), nên số của kNN không bị thổi phồng do trùng.

## Điều rút ra
1. **So với cách đang chạy (kNN trên 140 sản phẩm), model tốt hơn ở nhiều nhóm hàng:** toàn bộ 956 sản phẩm Spearman +0,17 (khoảng tin cậy [0,10; 0,25]); ngành khác +0,20 ([0,12; 0,27]). Ở trang sức hai bên ngang nhau khi đo chéo (+0,04, chưa phân biệt được), còn trên 49 trang sức tham chiếu model thấp hơn (−0,29, nhưng n nhỏ nên chưa kết luận được).
2. **Kho hiện gồm 49 trang sức và 83 sản phẩm ngành khác** (khoảng 63% là ngành khác), nên lợi ích ở ngành khác có phần lớn trong Kho. Điều này thay đổi kết luận ban đầu "không giúp được Kho" (đúng khi Kho toàn trang sức, không còn đúng).
3. Cách tốt nhất cho trang sức không phải model mà là **bộ tham chiếu lớn hơn**: kNN trên 956 sản phẩm hơn model 0,20 Spearman ở trang sức ([0,02; 0,40], có ý nghĩa), ngang model ở ngành khác. Đó là một thay đổi lớn hơn (đổi bộ tham chiếu, kéo theo C và điểm Kho), chưa làm.
4. **Cái giá của việc bật `"model"`:** điểm tổng đổi nhiều (Spearman 0,81 với điểm cũ, chênh trung bình 7,7 điểm, lớn nhất 37 trên 140 sản phẩm), khoảng D đổi từ 0..3,596 sang 0,298..2,837, Kho phải nạp lại, Khoa phải cập nhật C.1. Bộ chấm bởi người (`data/eval/human_ranking`) phải tạo lại nếu đổi.
5. Nhu cầu thị trường rút từ `listedNum` là tín hiệu yếu (Spearman tốt nhất khoảng 0,4) và là mức quan tâm của người bán trên CJ, không phải doanh số.

## Việc phía Backend
Không có. Contract C.1 giữ nguyên khoảng D hiện tại. Nếu sau này nhóm đổi bộ tham chiếu hoặc bật `"model"` thì khoảng D phải cập nhật lại (log khởi động in ra khoảng thực tế).
