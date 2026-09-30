import json
from bs4 import BeautifulSoup

with open("data/raw/products.json", "r") as f:
    products = json.load(f)

clean_products = []

for product in products:
    if product["productType"] != "SUPPLIER_PRODUCT":
        clean_products.append(product)

print(f"Tổng số sản phẩm gốc: {len(products)}")
print(f"Số sản phẩm sau khi lọc: {len(clean_products)}")

def strip_html(html_text):
    soup = BeautifulSoup(html_text, "html.parser")
    return soup.get_text()

with open("data/processed/clean_products.json", "w") as f:
    json.dump(clean_products, f, indent=2, ensure_ascii=False)

with open("data/processed/clean_products.json", "r") as f:
    check = json.load(f)
    print(f"Số sản phẩm trong file đã ghi: {len(check)}")