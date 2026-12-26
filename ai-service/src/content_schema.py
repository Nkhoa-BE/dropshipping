from pydantic import BaseModel, Field


class ProductContent(BaseModel):
    title: str = Field(
        description="Tiêu đề đăng bán, viết bằng tiếng Việt CÓ DẤU đầy đủ, không viết không dấu."
    )
    description: str = Field(
        description="Mô tả sản phẩm bằng tiếng Việt CÓ DẤU đầy đủ, văn bản thuần, chỉ dùng thông tin có trong dữ liệu."
    )
    keywords: list[str] = Field(
        description="Cụm từ khóa tiếng Việt CÓ DẤU, mỗi cụm là cách khách hàng thường tìm sản phẩm."
    )
    missing_info: list[str] = Field(
        description="Thông tin người bán cần tự bổ sung, viết tiếng Việt CÓ DẤU, mỗi mục một ý ngắn."
    )