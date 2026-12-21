# ÉVENTRA data model

```mermaid
erDiagram
    USER ||--o{ LOGIN_SESSION : opens
    USER ||--o{ BOOKING : places
    USER o|--o{ BOOKING : cancels
    CATEGORY ||--o{ EVENT : groups
    EVENT ||--o{ BOOKING : receives
    USER ||--o{ SIMULATION : requests
    BOOKING o|--o| SIMULATION : records

    USER {
        bigint id PK
        string name
        string email UK
        string password
        boolean is_staff
        boolean is_active
    }
    LOGIN_SESSION {
        string id PK
        bigint user_id FK
        timestamp expires_at
    }
    CATEGORY {
        bigint id PK
        string name UK
    }
    EVENT {
        bigint id PK
        bigint category_id FK
        string title
        string description
        string image_url
        string image
        string image_alt
        string guidelines
        boolean featured
        string demo_key UK
        string venue
        timestamp starts_at
        string timezone
        decimal price
        integer capacity
        boolean active
    }
    BOOKING {
        bigint id PK
        uuid public_id UK
        bigint user_id FK
        bigint event_id FK
        uuid request_key
        integer quantity
        decimal unit_price
        decimal total
        string status
        timestamp created_at
        timestamp cancelled_at
        bigint cancelled_by_id FK
    }
    SIMULATION {
        bigint id PK
        uuid reference UK
        bigint user_id FK
        bigint booking_id FK
        bigint event_id
        uuid request_key
        integer quantity
        decimal amount
        timestamp created_at
    }
```

Django also adds standard permission and user metadata. The password field holds a salted hash. A login session holds an identifier and expiry, never the raw bearer token.

PostgreSQL enforces a case-insensitive unique email, nonnegative capacity and price, a positive booking quantity and one request key per user. It calculates the total from quantity and the price at the time of reservation. A cancelled order requires a cancellation timestamp.

Event deletion is blocked when a booking exists. The reservation service locks the event row while checking capacity and saving or cancelling a booking. Simulation records hold an event identifier snapshot. A failed attempt has no booking and uses no inventory.
