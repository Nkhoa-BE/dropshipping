"""Model A: đoán tốc độ niêm yết của sản phẩm (nhãn D = log(1 + listedNum/tháng), xem demand_signal.py) từ embedding.
Chỉ gồm các hàm thuần (không đọc file, không in), để thử bằng dữ liệu giả có đáp án biết trước.

So sánh bốn cách đoán trên cùng đề thi:
  mean   luôn đoán bằng trung bình của phần học (mốc thấp nhất)
  knn    trung bình nhãn của k sản phẩm giống nhất (đúng cách D đang chấm điểm), chỉ tìm trong phần học
  ridge  hồi quy tuyến tính có phạt trên vector
  mlp    mạng nơ-ron nhỏ trên vector
Đánh giá bằng kiểm tra chéo: dữ liệu chia thành `folds` phần, lần lượt mỗi phần làm đề thi, phần còn lại để học; mọi sản phẩm
làm đề thi đúng một lần nên có dự đoán "chưa từng thấy" cho cả bộ dữ liệu."""
import numpy as np
from sklearn.linear_model import RidgeCV
from sklearn.model_selection import KFold
from sklearn.neural_network import MLPRegressor

from src.score_evaluation import spearman


def fold_indices(count, folds, seed):
    """[(chỉ số học, chỉ số thi), ...]: mỗi sản phẩm nằm trong phần thi đúng một lần; hai phần không giao nhau."""
    splitter = KFold(n_splits=folds, shuffle=True, random_state=seed)
    return [(train.tolist(), test.tolist()) for train, test in splitter.split(np.arange(count))]


def mean_predict(train_values, count):
    return np.full(count, float(np.mean(train_values)))

def knn_predict(ref_vectors, ref_values, queries, k):
    """Với mỗi vector hỏi: trung bình nhãn của k vector tham chiếu giống nhất. Vector đã chuẩn hóa độ dài 1
    nên tích vô hướng chính là độ giống (cùng hợp đồng với similarity.most_similar_to)."""
    sims = np.asarray(queries) @ np.asarray(ref_vectors).T
    top = np.argsort(-sims, axis=1)[:, :k]
    return np.asarray(ref_values, dtype=float)[top].mean(axis=1)


def fit_ridge(vectors, values, alphas, inner_folds, seed):
    """Ridge với mức phạt chọn bằng kiểm tra chéo bên trong phần học (không nhìn đề thi)."""
    inner = KFold(n_splits=inner_folds, shuffle=True, random_state=seed)
    return RidgeCV(alphas=list(alphas), cv=inner).fit(vectors, values)


def predict_linear(vectors, coef, intercept):
    """Dự đoán của model tuyến tính đã lưu: vector · hệ số + số hạng chặn. Nhận một vector hoặc một ma trận (mỗi hàng một vector)."""
    return np.asarray(vectors) @ np.asarray(coef) + intercept


def fit_mlp(vectors, values, hidden, l2, max_iter, seed):
    return MLPRegressor(hidden_layer_sizes=tuple(hidden), alpha=l2, max_iter=max_iter, early_stopping=True,
                        random_state=seed).fit(vectors, values)


def cross_validate(vectors, values, folds, seed, k, ridge_alphas, ridge_inner_folds, mlp_hidden, mlp_l2, mlp_max_iter):
    """Dự đoán chưa từng thấy cho từng sản phẩm của cả bộ dữ liệu, theo từng cách. Trả về
    ({"mean": [...], "knn": [...], "ridge": [...], "mlp": [...]}, [alpha Ridge đã chọn ở từng phần])."""
    vectors, values = np.asarray(vectors), np.asarray(values, dtype=float)
    predictions = {name: np.zeros(len(values)) for name in ("mean", "knn", "ridge", "mlp")}
    chosen_alphas = []
    for train, test in fold_indices(len(values), folds, seed):
        x_train, y_train, x_test = vectors[train], values[train], vectors[test]
        predictions["mean"][test] = mean_predict(y_train, len(test))
        predictions["knn"][test] = knn_predict(x_train, y_train, x_test, k)
        ridge = fit_ridge(x_train, y_train, ridge_alphas, ridge_inner_folds, seed)
        chosen_alphas.append(float(ridge.alpha_))
        predictions["ridge"][test] = ridge.predict(x_test)
        predictions["mlp"][test] = fit_mlp(x_train, y_train, mlp_hidden, mlp_l2, mlp_max_iter, seed).predict(x_test)
    return predictions, chosen_alphas


def mae(truth, predicted):
    return float(np.mean(np.abs(np.asarray(truth) - np.asarray(predicted))))


def rank_correlation(truth, predicted):
    """Hệ số Spearman; None khi một dãy là hằng số (ví dụ cách "mean" luôn đoán một giá trị)."""
    return spearman(truth, predicted)[0]


def bootstrap_difference(truth, a, b, statistic, rounds, level, seed):
    """Khoảng tin cậy của statistic(truth, a) − statistic(truth, b): lấy mẫu lại các sản phẩm có hoàn lại `rounds` lần.
    Khoảng không chứa 0 thì chênh lệch không phải do ngẫu nhiên của bộ dữ liệu. Lần lấy mẫu mà statistic không xác định thì bỏ."""
    truth, a, b = np.asarray(truth), np.asarray(a), np.asarray(b)
    if statistic(truth, a) is None or statistic(truth, b) is None:
        return None
    rng = np.random.default_rng(seed)
    diffs = []
    for _ in range(rounds):
        pick = rng.integers(0, len(truth), len(truth))
        left, right = statistic(truth[pick], a[pick]), statistic(truth[pick], b[pick])
        if left is not None and right is not None:
            diffs.append(left - right)
    tail = (1 - level) / 2 * 100
    low, high = np.percentile(diffs, [tail, 100 - tail])
    return {"difference": float(statistic(truth, a) - statistic(truth, b)), "low": float(low), "high": float(high),
            "excludesZero": bool(low > 0 or high < 0)}
