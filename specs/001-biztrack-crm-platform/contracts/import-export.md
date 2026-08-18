# API Contract: Import & Export

**Base Path**: `/api/import`, `/api/export`

---

## POST `/api/import`

Upload and process an Excel file with business data.

**Auth**: ADMIN

**Content-Type**: `multipart/form-data`

**Form Fields**:

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `file` | File | yes | Excel file (.xlsx or .xls) |
| `wilayaCode` | string | yes | Target wilaya (01–58) |

**Validation**:
- MIME type whitelist: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `application/vnd.ms-excel`
- Max file size: 10 MB (10,485,760 bytes). Exactly 10 MB accepted; 10 MB + 1 byte rejected.
- `wilayaCode`: valid code (01–58)

**Processing Pipeline**:
1. Validate file (MIME, size)
2. Parse with SheetJS
3. Map columns: `title→businessName`, `phone→phoneNumber`, `totalScore→googleRating`, `address→fullAddress`, `category→categories`
4. Per-row validation (Zod): require `phoneNumber`, `businessName`
5. Clamp `googleRating` to 1–5
6. Truncate `categories` to max 10
7. Deduplicate by `(phoneNumber, wilayaCode)` against existing DB records
8. Generate `BIZ-XXXXXXXX` IDs for valid rows
9. Bulk insert valid rows (`insertMany` with `ordered: false`)
10. Create ImportBatch document
11. Create audit log (IMPORT)

**Success Response** (200):
```json
{
  "success": true,
  "data": {
    "batchId": "IMP-XXXXXXXX",
    "fileName": "algiers_businesses.xlsx",
    "wilayaCode": "16",
    "totalRows": 500,
    "imported": 475,
    "skipped": 10,
    "duplicates": 12,
    "errors": [
      { "row": 23, "field": "phoneNumber", "message": "Missing phone number" },
      { "row": 67, "field": "businessName", "message": "Missing business name" }
    ]
  }
}
```

**Errors**:
- 400: Invalid wilaya code
- 413: File too large
- 415: Invalid MIME type

---

## GET `/api/import/template`

Download the import template Excel file.

**Auth**: ADMIN

**Response**: `.xlsx` file download with headers: title, phone, totalScore, address, category

---

## POST `/api/export`

Export filtered business data as Excel.

**Auth**: ADMIN

**Request Body**:
```json
{
  "fields": ["bizId", "businessName", "phoneNumber", "wilayaCode", "categories", "googleRating", "status", "leadScore"],
  "filters": {
    "status": "TREATED",
    "wilayaCode": "16",
    "minRating": 3
  }
}
```

**Validation**:
- `fields`: non-empty array of valid field names
- `filters`: same schema as GET `/api/businesses` query params

**Processing**:
1. Query businesses matching filters (same logic as GET list)
2. Generate Excel with ExcelJS (selected fields as columns)
3. Stream as `.xlsx` download

**Response**: `.xlsx` file download

**Side Effects**: Create audit log (EXPORT) with field/filter metadata.
