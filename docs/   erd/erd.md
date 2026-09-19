# ERD - AI Dropship Assistant

```mermaid
erDiagram
    USER {
        int id PK
        string email
        string passwordHash
        datetime createdAt
        datetime updatedAt
    }
    PRODUCT {
        int id PK
        int userId FK
        string name
        decimal price
        decimal cost
        string description
        datetime createdAt
        datetime updatedAt
    }
    SUPPLIER {
        int id PK
        int userId FK
        string name
        string contactInfo
        datetime createdAt
        datetime updatedAt
    }
    PRODUCT_SUPPLIER {
        int id PK
        int productId FK
        int supplierId FK
        decimal sourcePrice
        datetime createdAt
        datetime updatedAt
    }
    PRODUCT_ANALYSIS {
        int id PK
        int productId FK "unique"
        decimal competitivenessScore
        json similarProducts
        decimal overallScore
        int rank
        datetime analyzedAt
    }
    CONTENT {
        int id PK
        int productId FK
        string title
        string description
        string keywords
        string hashtags
        string status
        datetime createdAt
        datetime updatedAt
    }
    COMPLIANCE_CHECK {
        int id PK
        int contentId FK
        string status
        json warningDetails
        datetime checkedAt
    }
    COST {
        int id PK
        int productId FK
        decimal amount
        string description
        date date
        datetime createdAt
    }
    REVENUE {
        int id PK
        int productId FK
        decimal amount
        string description
        date date
        datetime createdAt
    }

    USER ||--o{ PRODUCT : owns
    USER ||--o{ SUPPLIER : owns
    PRODUCT ||--o{ PRODUCT_SUPPLIER : has
    SUPPLIER ||--o{ PRODUCT_SUPPLIER : suppliesTo
    PRODUCT ||--o| PRODUCT_ANALYSIS : "analyzed as"
    PRODUCT ||--o{ CONTENT : has
    CONTENT ||--o{ COMPLIANCE_CHECK : "checked by"
    PRODUCT ||--o{ COST : incurs
    PRODUCT ||--o{ REVENUE : generates
```
