# Căn cứ của công thức điểm Research

Tài liệu cho báo cáo và buổi bảo vệ. Số liệu đo ngày 01/12/2026 trên bộ tham chiếu 140 sản phẩm CJ; chạy lại bằng các lệnh ở mục 6.

## 1. Công thức

```
overallScore = (0,10·P + 0,45·D + 0,45·(1 − C)) × 100
```

| Ký hiệu | Ý nghĩa | Cách tính | Mã nguồn |
|---|---|---|---|
| P | Biên lợi nhuận | (giá bán − giá vốn) / giá bán, cắt về 0..1; thiếu giá vốn thì 0 | `src/scoring.py` |
| D | Nhu cầu thị trường | Trung bình `log(1 + listedNum / số tháng tuổi)` của 5 sản phẩm CJ giống nhất, chuẩn hóa min-max theo bộ tham chiếu | `src/demand_signal.py` |
| C | Mức cạnh tranh | Độ giống ngữ nghĩa trung bình với 5 sản phẩm CJ giống nhất, chuẩn hóa min-max | `src/research_scorer.py` |

## 2. Phần có căn cứ

- **Cách ghép điểm.** Đây là *mô hình tổng có trọng số* (Weighted Sum Model, còn gọi SAW), phương pháp cơ bản của ra quyết định đa tiêu chí (MCDM). Triantaphyllou (2000) so sánh WSM với WPM, AHP, ELECTRE, TOPSIS [1].
- **Phân tích độ nhạy của trọng số.** Đây là bước được khuyến nghị khi áp dụng MCDM [2]. Nhóm đã làm ở mục 4.
- **Độ giống ngữ nghĩa (C).** Embedding câu của Sentence-BERT so sánh được bằng cosine [3]. Model `paraphrase-multilingual-MiniLM-L12-v2` được huấn luyện theo phương pháp chưng cất đa ngôn ngữ [4], nên câu hỏi tiếng Việt so được với tên sản phẩm tiếng Anh.
- **Chia đều khi chưa có dữ liệu để học trọng số.** Dawes (1979) chỉ ra rằng mô hình tuyến tính với trọng số "không tối ưu", ví dụ chia đều, thường dự đoán tốt không kém mô hình tối ưu, và tốt hơn phán đoán chủ quan [5].

## 3. Phần do nhóm tự đặt (phải nói rõ khi bảo vệ)

- **Trọng số 0,10 / 0,45 / 0,45 không lấy từ tài liệu nào và chưa được học từ dữ liệu.** Contract C.1 cũng ghi đây là "giá trị khởi tạo, chưa kiểm chứng thực nghiệm".
- **Vì sao lợi nhuận chỉ 0,10:**
  1. Điểm này đánh giá *cơ hội của sản phẩm trên thị trường*. Nhu cầu và cạnh tranh là đặc điểm của thị trường mà người bán không đổi được. Lợi nhuận thì người bán tự quyết định bằng giá, và Cố vấn tài chính trên Trang chủ tính riêng lãi/lỗ thật của từng sản phẩm.
  2. Trên dữ liệu CJ, biên lợi nhuận gần như hằng số (0,903..0,963), vì giá gợi ý của CJ chỉ là giá nhập nhân khoảng 10–26 lần. Tiêu chí này hầu như không phân biệt được sản phẩm.
- **Vì sao D và C mỗi bên 0,45:** không có cơ sở để coi bên nào quan trọng hơn, nên chia đều theo lập luận ở [5].
- **Ba tiêu chí lợi nhuận, nhu cầu, cạnh tranh:** **chưa tìm thấy nghiên cứu học thuật** nào về tiêu chí chọn sản phẩm dropshipping. Các nguồn tìm được là blog của công ty bán công cụ. Một nguồn trong số đó (Productlair, phân tích 219 sản phẩm của chính họ) cho rằng *biên lợi nhuận là yếu tố dự báo doanh số mạnh nhất* [6], ngược với trọng số thấp của nhóm. Nguồn này có lợi ích thương mại và không được bình duyệt, nhưng nên nêu ra để hội đồng thấy nhóm đã tìm hiểu.
- **D và C đều là chỉ số đại diện (proxy), không phải doanh số.** `listedNum` là số lần người bán đưa sản phẩm lên cửa hàng của họ trên CJ, nghĩa là mức quan tâm của *người bán*, không phải lượng mua của *khách*. C đo độ giống trong một bộ tham chiếu chỉ có 140 sản phẩm, không phải toàn bộ thị trường.

## 4. Bằng chứng: phân tích độ nhạy của trọng số

Lệnh `python evaluate_weights.py`, kết quả lưu trong `data/eval/results/weight_sensitivity.json`. Mỗi sản phẩm được chấm đúng như khi xuất Kho: loại chính nó khỏi tập so sánh, và không có giá vốn nên P = 0. Spearman đo mức giống nhau của hai cách xếp hạng (1 là giống hệt).

| Bộ trọng số (P / D / C) | 140 sản phẩm tham chiếu: Spearman, trùng top 10 | 49 sản phẩm Kho: Spearman, trùng top 10 |
|---|---|---|
| 0,10 / 0,45 / 0,45 (đang dùng) | 1,00, 10/10 | 1,00, 10/10 |
| 0,10 / 0,50 / 0,40 | 0,994, 10/10 | 0,991, 9/10 |
| 0,10 / 0,40 / 0,50 | 0,996, 9/10 | 0,987, 9/10 |
| 0,10 / 0,60 / 0,30 | 0,929, 9/10 | 0,910, 5/10 |
| 0,10 / 0,30 / 0,60 | 0,976, 9/10 | 0,852, 7/10 |
| Chỉ D | 0,328, 1/10 | 0,412, 4/10 |
| Chỉ (1 − C) | 0,912, 5/10 | 0,537, 5/10 |

Đọc kết quả:
- **Đổi nhẹ trọng số (±0,05) thì thứ hạng gần như không đổi** (Spearman ≥ 0,987). Kết quả không phụ thuộc vào con số trọng số chính xác.
- **Đổi mạnh tỷ lệ D:C thì top 10 của Kho thay đổi**, có thể chỉ còn giữ 5/10. Vì vậy trọng số là một lựa chọn thiết kế thực sự, đặt trong `config.SCORE_WEIGHTS`.
- **Phát hiện: trọng số bằng nhau nhưng ảnh hưởng không bằng nhau.** Trên 140 sản phẩm, (1 − C) phân tán gấp khoảng 2,3 lần D (độ lệch chuẩn 0,228 so với 0,097). Thứ hạng khi chỉ dùng C khớp với thứ hạng hiện tại tới 0,912, còn chỉ dùng D chỉ khớp 0,328. Nghĩa là trên thực tế **cạnh tranh chi phối điểm**. Nguyên nhân: D là trung bình của 5 sản phẩm nên bị nén lại, chỉ còn trong khoảng 0,156..0,598. Hướng xử lý (chưa làm): chuẩn hóa theo thứ hạng hoặc theo z-score thay cho min-max, rồi đo lại.
- **D và (1 − C) tương quan nghịch trên Kho (−0,45):** sản phẩm được nhiều người bán quan tâm thì cũng nhiều cạnh tranh. Đây là lý do phải gộp cả hai tiêu chí. Trên 140 sản phẩm thì gần như không tương quan (−0,06).
- **Không đo được độ nhạy của P** trên dữ liệu tham chiếu, vì P bằng 0 ở mọi sản phẩm (Kho không dùng giá vốn). Ảnh hưởng của P chỉ có khi người dùng nhập giá vốn, và tối đa là 10 điểm.

## 5. Bằng chứng còn thiếu và cách bổ sung

- **Chưa có dữ liệu bán hàng thật**, nên chưa chứng minh được "điểm cao thì bán chạy". Đây là hạn chế chính.
- **Đánh giá bởi người** (đã chuẩn bị, chờ người chấm). 20 sản phẩm được chọn rải đều theo điểm, thứ tự xáo trộn cố định, người chấm không thấy điểm của hệ thống. Mỗi người chấm 1–5 cho câu hỏi "sản phẩm này có cơ hội bán tốt ở Việt Nam không", chỉ xét nhu cầu và cạnh tranh, không xét giá. Sau đó so bằng Spearman với điểm tổng, với riêng D và với riêng (1 − C). Mức đồng ý giữa những người chấm với nhau là mức trần hợp lý mà hệ thống có thể đạt.
  - Với 20 sản phẩm, Spearman phải lớn hơn khoảng 0,44 mới có ý nghĩa thống kê ở mức 5% (script in kèm p-value).
  - Người đã từng xem điểm của hệ thống (Duy) không nên chấm, vì sẽ bị thiên lệch.
- **Model A (tự train)** sẽ cho thêm bằng chứng cho phần D.

## 6. Cách chạy lại

```powershell
python evaluate_weights.py          # độ nhạy trọng số -> data/eval/results/weight_sensitivity.json
python prepare_human_eval.py        # tạo phieu_cham.html, mau_cham_diem.csv (gửi đi), dap_an_he_thong.json (giữ lại)
# đặt các phiếu đã chấm (.csv) vào data/eval/human_ranking/ratings/
python evaluate_human_eval.py       # -> data/eval/results/human_eval.json
python try_score_evaluation.py      # kiểm thử các công cụ trên (21 ca)
```
Đổi các bộ trọng số đem so trong `data/eval/weight_scenarios.json`. Khi đã có phiếu trong `ratings/`, `prepare_human_eval.py` từ chối tạo lại bộ sản phẩm.

## 7. Mẫu câu trả lời hội đồng

> "Công thức dùng mô hình tổng có trọng số, phương pháp cơ bản của ra quyết định đa tiêu chí, với ba tiêu chí: lợi nhuận, nhu cầu, cạnh tranh. Trọng số do nhóm đặt dựa trên lập luận, không học từ dữ liệu, vì nhóm không có dữ liệu bán hàng thật. Lợi nhuận có trọng số thấp vì người bán tự quyết bằng giá; lãi/lỗ thật được tính riêng ở Cố vấn tài chính. Nhu cầu và cạnh tranh được chia đều vì không có cơ sở để ưu tiên bên nào, theo lập luận của Dawes về trọng số bằng nhau. Nhóm đã phân tích độ nhạy: đổi trọng số ±0,05 thì thứ hạng gần như giữ nguyên (Spearman ≥ 0,987), nhưng đổi mạnh tỷ lệ thì top 10 thay đổi. Nhóm cũng phát hiện cạnh tranh đang chi phối điểm vì độ phân tán lớn hơn, và đã ghi vào hạn chế. Để kiểm chứng, nhóm cho người chấm độc lập rồi so bằng Spearman [kết quả]."

Nếu hội đồng hỏi *"Có tài liệu nào nói chọn sản phẩm theo ba tiêu chí này không?"*: trả lời thật là chưa tìm thấy nghiên cứu học thuật, chỉ có tài liệu thực hành, và một nguồn trong đó cho rằng lợi nhuận quan trọng nhất. Nêu lý do nhóm vẫn để lợi nhuận thấp (mục 3), và nói rằng trọng số chỉnh được trong cấu hình.

## Tài liệu tham khảo

1. E. Triantaphyllou. *Multi-Criteria Decision Making Methods: A Comparative Study*. Applied Optimization, vol. 44. Springer, 2000. DOI: 10.1007/978-1-4757-3157-6. https://www.springer.com/us/book/9780792366072
2. E. Triantaphyllou, A. Sánchez. "A Sensitivity Analysis Approach for Some Deterministic Multi-Criteria Decision-Making Methods". *Decision Sciences*, 28(1), 151–194, 1997. DOI: 10.1111/j.1540-5915.1997.tb01306.x
3. N. Reimers, I. Gurevych. "Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks". EMNLP-IJCNLP 2019, 3982–3992. DOI: 10.18653/v1/D19-1410. https://aclanthology.org/D19-1410
4. N. Reimers, I. Gurevych. "Making Monolingual Sentence Embeddings Multilingual using Knowledge Distillation". EMNLP 2020, 4512–4525. DOI: 10.18653/v1/2020.emnlp-main.365. https://aclanthology.org/2020.emnlp-main.365
5. R. M. Dawes. "The robust beauty of improper linear models in decision making". *American Psychologist*, 34(7), 571–582, 1979. https://www.cmu.edu/dietrich/sds/docs/dawes/the-robust-beauty-of-improper-linear-models-in-decision-making.pdf
6. (Không bình duyệt, nguồn thương mại) Productlair. "How to Evaluate Dropshipping Products (Scoring Guide)". https://productlair.com/blog/how-to-evaluate-dropshipping-products

Các nguồn 1–5 đã được kiểm tra là có thật (tên, tác giả, nơi đăng, DOI) ngày 01/12/2026. Trước khi đưa vào báo cáo, nên mở bản gốc để kiểm tra lại số trang và câu trích dẫn.
