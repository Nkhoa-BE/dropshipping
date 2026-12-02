"""Dịch hàng loạt bằng Gemini theo lô, dùng chung cho tên sản phẩm (name_translator.py) và mô tả (description_translator.py).
Mỗi lô gửi một danh sách đánh số; kết quả được ghép về từng mục theo số thứ tự, kiểm từng bản dịch, bản hỏng được gửi lại ở vòng sau."""
from src.content_generator import LLMUnavailableError


def parse_batch(sources, items, text_of, problem_of, noun):
    """Ghép kết quả Gemini về từng văn bản gốc. Trả về (đạt {số thứ tự: bản dịch}, hỏng {số thứ tự: lý do}).
    Số thứ tự thiếu hoặc lạ đều được xử lý: thiếu thì tính là hỏng, lạ thì bỏ qua. text_of(item) lấy chữ đã dịch,
    problem_of(gốc, dịch) trả lý do hỏng hoặc None, noun ("tên", "mô tả") chỉ để viết câu báo lỗi."""
    by_index = {}
    for item in items:
        by_index.setdefault(item.index, text_of(item).strip())     # trùng số thứ tự thì lấy bản đầu
    good, bad = {}, {}
    for i, source in enumerate(sources, start=1):
        if i not in by_index:
            bad[i] = f"Gemini không trả kết quả cho {noun} này"
            continue
        problem = problem_of(source, by_index[i])
        if problem:
            bad[i] = f"{problem}: {by_index[i]!r}"
        else:
            good[i] = by_index[i]
    return good, bad


def run_batches(todo, store, translate, text_of, problem_of, noun, batch_size, rounds, after_batch):
    """Dịch các mục trong todo ([(khóa, văn bản gốc)]) và ghi vào store ({khóa: bản dịch}, cập nhật tại chỗ).
    Bản dịch hỏng được gửi lại ở vòng sau, tối đa `rounds` vòng. after_batch(store) được gọi sau mỗi lô
    (để lưu file và chờ giữa các lần gọi). Trả về {khóa: lý do} của các mục vẫn chưa dịch được."""
    failures = {}
    for _ in range(rounds):
        failures = {}
        for start in range(0, len(todo), batch_size):
            batch = todo[start:start + batch_size]
            sources = [text for _, text in batch]
            try:
                good, bad = parse_batch(sources, translate(sources), text_of, problem_of, noun)
            except (LLMUnavailableError, ValueError) as e:
                good, bad = {}, {i: f"lỗi gọi Gemini: {e}" for i in range(1, len(batch) + 1)}
            for i, translated in good.items():
                store[batch[i - 1][0]] = translated
            for i, reason in bad.items():
                failures[batch[i - 1][0]] = reason
            after_batch(store)
        todo = [item for item in todo if item[0] in failures]
        if not todo:
            break
    return failures
