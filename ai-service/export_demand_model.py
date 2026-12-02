"""Train bản cuối của model A trên toàn bộ dữ liệu train và ghi vào data/models/demand_model.json.
Chạy: python export_demand_model.py      (không gọi mạng; vài giây nếu đã có embedding của dữ liệu train)

Chạy sau train_demand_model.py: file đó đo model A có đáng dùng không (kiểm tra chéo), file này mới tạo model để dịch vụ nạp.
Chỉ có tác dụng khi config.DEMAND_SOURCE = "model" (xem config.py). Chạy lại khi đổi dữ liệu train hoặc model embedding."""
from datetime import datetime

from src import config
from src.demand_data import load_training_set
from src.demand_model import fit_ridge, mae, predict_linear
from src.demand_model_store import save_linear_model


def main():
    try:
        products, vectors, labels = load_training_set()
    except ValueError as e:
        raise SystemExit(str(e))
    ridge = fit_ridge(vectors, labels, config.DEMAND_RIDGE_ALPHAS, config.DEMAND_RIDGE_INNER_FOLDS, config.DEMAND_MODEL_SEED)
    save_linear_model(config.DEMAND_MODEL_PATH, ridge.coef_, ridge.intercept_, config.EMBEDDING_MODEL_NAME,
                      trainedOn=len(products), alpha=float(ridge.alpha_), seed=config.DEMAND_MODEL_SEED,
                      trainedAt=datetime.now().astimezone().isoformat(timespec="seconds"),
                      label="log(1 + listedNum / số tháng tuổi), xem src/demand_signal.py")
    predicted = predict_linear(vectors, ridge.coef_, ridge.intercept_)
    print(f"Đã train trên {len(products)} sản phẩm, alpha = {ridge.alpha_}; ghi {config.DEMAND_MODEL_PATH}")
    print(f"Sai số trên chính dữ liệu train (chỉ để kiểm tra file chạy, KHÔNG phải chất lượng thật): MAE {mae(labels, predicted):.3f}")
    print("Chất lượng thật xem data/eval/results/demand_model_comparison.json (kiểm tra chéo).")


if __name__ == "__main__":
    main()
