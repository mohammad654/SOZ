-- Soz Publishing - the whole schema of SOZ-INSTRUCTIONS.md §8.
-- Conventions: id bigint identity, created_at/updated_at timestamptz, money numeric(12,2),
-- percentages numeric(5,2), text statuses with a CHECK, multilingual text as jsonb.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ---------------------------------------------------------------- accounts

CREATE TABLE users (
    id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email                   text        NOT NULL,
    password_hash           text        NOT NULL,
    role                    text        NOT NULL DEFAULT 'READER',
    enabled                 boolean     NOT NULL DEFAULT true,
    email_verified_at       timestamptz,
    locale                  text        NOT NULL DEFAULT 'nl',
    first_name              text,
    last_name               text,
    phone                   text,
    address_line1           text,
    address_line2           text,
    postal_code             text,
    city                    text,
    country                 text,
    marketing_consent_at    timestamptz,
    marketing_consent_text  text,
    anonymised_at           timestamptz,
    last_sign_in_at         timestamptz,
    created_at              timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT users_role_check CHECK (role IN ('READER', 'WRITER', 'STAFF', 'OWNER')),
    CONSTRAINT users_email_shape CHECK (position('@' IN email) > 1)
);
-- Email is unique without regard to case.
CREATE UNIQUE INDEX users_email_unique ON users (lower(email));
CREATE INDEX users_role_idx ON users (role) WHERE enabled;

CREATE TABLE user_tokens (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     bigint      REFERENCES users (id) ON DELETE CASCADE,
    token_hash  text        NOT NULL,
    purpose     text        NOT NULL,
    email       text,
    expires_at  timestamptz NOT NULL,
    used_at     timestamptz,
    created_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT user_tokens_purpose_check CHECK (purpose IN
        ('EMAIL_VERIFY', 'PASSWORD_RESET', 'NEWSLETTER_CONFIRM', 'NEWSLETTER_UNSUBSCRIBE'))
);
CREATE UNIQUE INDEX user_tokens_hash_unique ON user_tokens (token_hash);
CREATE INDEX user_tokens_user_idx ON user_tokens (user_id, purpose);
CREATE INDEX user_tokens_expiry_idx ON user_tokens (expires_at) WHERE used_at IS NULL;

-- Spring Session JDBC. Created here, so the application never writes its own schema.
CREATE TABLE SPRING_SESSION (
    PRIMARY_ID            char(36) NOT NULL,
    SESSION_ID            char(36) NOT NULL,
    CREATION_TIME         bigint   NOT NULL,
    LAST_ACCESS_TIME      bigint   NOT NULL,
    MAX_INACTIVE_INTERVAL int      NOT NULL,
    EXPIRY_TIME           bigint   NOT NULL,
    PRINCIPAL_NAME        varchar(100),
    CONSTRAINT SPRING_SESSION_PK PRIMARY KEY (PRIMARY_ID)
);
CREATE UNIQUE INDEX SPRING_SESSION_IX1 ON SPRING_SESSION (SESSION_ID);
CREATE INDEX SPRING_SESSION_IX2 ON SPRING_SESSION (EXPIRY_TIME);
CREATE INDEX SPRING_SESSION_IX3 ON SPRING_SESSION (PRINCIPAL_NAME);

CREATE TABLE SPRING_SESSION_ATTRIBUTES (
    SESSION_PRIMARY_ID char(36)     NOT NULL,
    ATTRIBUTE_NAME     varchar(200) NOT NULL,
    ATTRIBUTE_BYTES    bytea        NOT NULL,
    CONSTRAINT SPRING_SESSION_ATTRIBUTES_PK PRIMARY KEY (SESSION_PRIMARY_ID, ATTRIBUTE_NAME),
    CONSTRAINT SPRING_SESSION_ATTRIBUTES_FK FOREIGN KEY (SESSION_PRIMARY_ID)
        REFERENCES SPRING_SESSION (PRIMARY_ID) ON DELETE CASCADE
);

-- ---------------------------------------------------------------- files

CREATE TABLE stored_files (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    storage_name  text        NOT NULL,
    original_name text        NOT NULL,
    content_type  text        NOT NULL,
    size_bytes    bigint      NOT NULL,
    visibility    text        NOT NULL DEFAULT 'PRIVATE',
    uploaded_by   bigint      REFERENCES users (id) ON DELETE SET NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT stored_files_visibility_check CHECK (visibility IN ('PUBLIC', 'PRIVATE')),
    CONSTRAINT stored_files_size_check CHECK (size_bytes > 0)
);
CREATE UNIQUE INDEX stored_files_name_unique ON stored_files (storage_name);

-- ---------------------------------------------------------------- catalogue

CREATE TABLE authors (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug          text        NOT NULL,
    name          text        NOT NULL,
    user_id       bigint      REFERENCES users (id) ON DELETE SET NULL,
    photo_file_id bigint      REFERENCES stored_files (id) ON DELETE SET NULL,
    bio           jsonb       NOT NULL DEFAULT '{}'::jsonb,
    languages     text[]      NOT NULL DEFAULT '{}',
    country       text,
    website       text,
    published     boolean     NOT NULL DEFAULT false,
    sort_name     text,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX authors_slug_unique ON authors (slug);
CREATE UNIQUE INDEX authors_user_unique ON authors (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX authors_published_idx ON authors (published, sort_name);

CREATE TABLE genres (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug       text        NOT NULL,
    name       jsonb       NOT NULL DEFAULT '{}'::jsonb,
    sort_order int         NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX genres_slug_unique ON genres (slug);

CREATE TABLE books (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug                text          NOT NULL,
    language            text          NOT NULL,
    title               jsonb         NOT NULL DEFAULT '{}'::jsonb,
    subtitle            jsonb         NOT NULL DEFAULT '{}'::jsonb,
    summary_short       jsonb         NOT NULL DEFAULT '{}'::jsonb,
    summary_long        jsonb         NOT NULL DEFAULT '{}'::jsonb,
    meta_description    jsonb         NOT NULL DEFAULT '{}'::jsonb,
    pages               int,
    format              text,
    binding             text,
    isbn                text,
    published_on        date,
    price               numeric(12,2) NOT NULL DEFAULT 0,
    sale_price          numeric(12,2),
    vat_rate            numeric(5,2)  NOT NULL DEFAULT 9.00,
    fixed_price         boolean       NOT NULL DEFAULT false,
    stock               int           NOT NULL DEFAULT 0,
    weight_grams        int           NOT NULL DEFAULT 400,
    status              text          NOT NULL DEFAULT 'DRAFT',
    featured            boolean       NOT NULL DEFAULT false,
    cover_file_id       bigint        REFERENCES stored_files (id) ON DELETE SET NULL,
    preview_pdf_file_id bigint        REFERENCES stored_files (id) ON DELETE SET NULL,
    search_text         text          NOT NULL DEFAULT '',
    created_at          timestamptz   NOT NULL DEFAULT now(),
    updated_at          timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT books_status_check CHECK (status IN ('DRAFT', 'PUBLISHED', 'COMING_SOON')),
    CONSTRAINT books_binding_check CHECK (binding IS NULL OR binding IN ('PAPERBACK', 'HARDCOVER')),
    CONSTRAINT books_stock_check CHECK (stock >= 0),
    CONSTRAINT books_price_check CHECK (price >= 0),
    CONSTRAINT books_sale_price_check CHECK (sale_price IS NULL OR (sale_price >= 0 AND sale_price <= price)),
    CONSTRAINT books_vat_check CHECK (vat_rate >= 0 AND vat_rate <= 100),
    CONSTRAINT books_weight_check CHECK (weight_grams > 0),
    CONSTRAINT books_pages_check CHECK (pages IS NULL OR pages > 0)
);
CREATE UNIQUE INDEX books_slug_unique ON books (slug);
CREATE UNIQUE INDEX books_isbn_unique ON books (isbn) WHERE isbn IS NOT NULL;
CREATE INDEX books_status_idx ON books (status, published_on DESC);
CREATE INDEX books_language_idx ON books (language) WHERE status = 'PUBLISHED';
CREATE INDEX books_featured_idx ON books (featured) WHERE status = 'PUBLISHED';
CREATE INDEX books_price_idx ON books (price);
CREATE INDEX books_search_idx ON books USING gin (search_text gin_trgm_ops);

CREATE TABLE book_authors (
    book_id    bigint NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    author_id  bigint NOT NULL REFERENCES authors (id) ON DELETE CASCADE,
    role       text   NOT NULL DEFAULT 'AUTHOR',
    sort_order int    NOT NULL DEFAULT 0,
    PRIMARY KEY (book_id, author_id),
    CONSTRAINT book_authors_role_check CHECK (role IN ('AUTHOR', 'TRANSLATOR', 'EDITOR', 'ILLUSTRATOR'))
);
CREATE INDEX book_authors_author_idx ON book_authors (author_id);

CREATE TABLE book_genres (
    book_id  bigint NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    genre_id bigint NOT NULL REFERENCES genres (id) ON DELETE CASCADE,
    PRIMARY KEY (book_id, genre_id)
);
CREATE INDEX book_genres_genre_idx ON book_genres (genre_id);

CREATE TABLE book_preview_pages (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id       bigint      NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    page_number   int         NOT NULL,
    image_file_id bigint      NOT NULL REFERENCES stored_files (id) ON DELETE CASCADE,
    sort_order    int         NOT NULL DEFAULT 0,
    created_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT book_preview_page_check CHECK (page_number > 0)
);
CREATE UNIQUE INDEX book_preview_unique ON book_preview_pages (book_id, page_number);

CREATE TABLE reviews (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id     bigint      NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    user_id     bigint      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    rating      int         NOT NULL,
    title       text,
    body        text,
    status      text        NOT NULL DEFAULT 'PENDING',
    created_at  timestamptz NOT NULL DEFAULT now(),
    approved_at timestamptz,
    approved_by bigint      REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT reviews_rating_check CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT reviews_status_check CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED'))
);
CREATE UNIQUE INDEX reviews_one_per_reader ON reviews (book_id, user_id);
CREATE INDEX reviews_status_idx ON reviews (status, created_at DESC);

CREATE TABLE favourites (
    user_id    bigint      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    book_id    bigint      NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, book_id)
);
CREATE INDEX favourites_book_idx ON favourites (book_id);

-- ---------------------------------------------------------------- content

CREATE TABLE posts (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug          text        NOT NULL,
    type          text        NOT NULL DEFAULT 'NEWS',
    title         jsonb       NOT NULL DEFAULT '{}'::jsonb,
    intro         jsonb       NOT NULL DEFAULT '{}'::jsonb,
    body          jsonb       NOT NULL DEFAULT '{}'::jsonb,
    event_at      timestamptz,
    event_end_at  timestamptz,
    place         text,
    book_id       bigint      REFERENCES books (id) ON DELETE SET NULL,
    author_id     bigint      REFERENCES authors (id) ON DELETE SET NULL,
    image_file_id bigint      REFERENCES stored_files (id) ON DELETE SET NULL,
    status        text        NOT NULL DEFAULT 'DRAFT',
    published_at  timestamptz,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT posts_type_check CHECK (type IN ('NEWS', 'PRESENTATION', 'SIGNING', 'CULTURE', 'FAIR', 'INTERVIEW')),
    CONSTRAINT posts_status_check CHECK (status IN ('DRAFT', 'PUBLISHED')),
    CONSTRAINT posts_event_order CHECK (event_end_at IS NULL OR event_at IS NULL OR event_end_at >= event_at)
);
CREATE UNIQUE INDEX posts_slug_unique ON posts (slug);
CREATE INDEX posts_published_idx ON posts (status, published_at DESC);
CREATE INDEX posts_event_idx ON posts (event_at) WHERE event_at IS NOT NULL;
CREATE INDEX posts_book_idx ON posts (book_id);
CREATE INDEX posts_author_idx ON posts (author_id);

CREATE TABLE pages (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug       text        NOT NULL,
    title      jsonb       NOT NULL DEFAULT '{}'::jsonb,
    body       jsonb       NOT NULL DEFAULT '{}'::jsonb,
    legal      boolean     NOT NULL DEFAULT false,
    concept    boolean     NOT NULL DEFAULT true,
    status     text        NOT NULL DEFAULT 'PUBLISHED',
    updated_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pages_status_check CHECK (status IN ('DRAFT', 'PUBLISHED'))
);
CREATE UNIQUE INDEX pages_slug_unique ON pages (slug);

CREATE TABLE contact_messages (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       text        NOT NULL,
    email      text        NOT NULL,
    phone      text,
    subject    text,
    message    text        NOT NULL,
    kind       text        NOT NULL DEFAULT 'CONTACT',
    locale     text        NOT NULL DEFAULT 'nl',
    created_at timestamptz NOT NULL DEFAULT now(),
    handled_at timestamptz,
    handled_by bigint      REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT contact_kind_check CHECK (kind IN ('CONTACT', 'BUSINESS'))
);
CREATE INDEX contact_messages_new_idx ON contact_messages (created_at DESC) WHERE handled_at IS NULL;

CREATE TABLE newsletter_subscribers (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email           text        NOT NULL,
    name            text,
    locale          text        NOT NULL DEFAULT 'nl',
    wants_books     boolean     NOT NULL DEFAULT true,
    wants_events    boolean     NOT NULL DEFAULT true,
    wants_offers    boolean     NOT NULL DEFAULT false,
    confirmed_at    timestamptz,
    unsubscribed_at timestamptz,
    consent_at      timestamptz,
    consent_text    text,
    created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX newsletter_email_unique ON newsletter_subscribers (lower(email));
CREATE INDEX newsletter_active_idx ON newsletter_subscribers (confirmed_at)
    WHERE confirmed_at IS NOT NULL AND unsubscribed_at IS NULL;

CREATE TABLE campaigns (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject    jsonb       NOT NULL DEFAULT '{}'::jsonb,
    body       jsonb       NOT NULL DEFAULT '{}'::jsonb,
    interest   text        NOT NULL DEFAULT 'BOOKS',
    status     text        NOT NULL DEFAULT 'DRAFT',
    sent_at    timestamptz,
    sent_count int         NOT NULL DEFAULT 0,
    created_by bigint      REFERENCES users (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT campaigns_interest_check CHECK (interest IN ('BOOKS', 'EVENTS', 'OFFERS')),
    CONSTRAINT campaigns_status_check CHECK (status IN ('DRAFT', 'SENT'))
);

-- ---------------------------------------------------------------- shop

CREATE TABLE orders (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    number            text          NOT NULL,
    token             text          NOT NULL,
    status            text          NOT NULL DEFAULT 'QUOTE',
    user_id           bigint        REFERENCES users (id) ON DELETE SET NULL,
    email             text          NOT NULL,
    first_name        text,
    last_name         text,
    phone             text,
    address_line1     text,
    address_line2     text,
    postal_code       text,
    city              text,
    country           text          NOT NULL DEFAULT 'NL',
    language          text          NOT NULL DEFAULT 'nl',
    note              text,
    items_total       numeric(12,2) NOT NULL DEFAULT 0,
    shipping_amount   numeric(12,2) NOT NULL DEFAULT 0,
    discount_amount   numeric(12,2) NOT NULL DEFAULT 0,
    vat_amount        numeric(12,2) NOT NULL DEFAULT 0,
    total             numeric(12,2) NOT NULL DEFAULT 0,
    currency          text          NOT NULL DEFAULT 'EUR',
    discount_code     text,
    quote_expires_at  timestamptz,
    payment_due_at    timestamptz,
    tracking_code     text,
    carrier           text,
    anonymised_at     timestamptz,
    created_at        timestamptz   NOT NULL DEFAULT now(),
    updated_at        timestamptz   NOT NULL DEFAULT now(),
    paid_at           timestamptz,
    packed_at         timestamptz,
    shipped_at        timestamptz,
    delivered_at      timestamptz,
    cancelled_at      timestamptz,
    refunded_at       timestamptz,
    stock_returned_at timestamptz,
    CONSTRAINT orders_status_check CHECK (status IN
        ('QUOTE', 'PENDING_PAYMENT', 'PAID', 'PACKED', 'SHIPPED', 'DELIVERED',
         'CANCELLED', 'EXPIRED', 'REFUNDED')),
    CONSTRAINT orders_amounts_check CHECK (items_total >= 0 AND shipping_amount >= 0
        AND discount_amount >= 0 AND vat_amount >= 0 AND total >= 0)
);
CREATE UNIQUE INDEX orders_number_unique ON orders (number);
CREATE UNIQUE INDEX orders_token_unique ON orders (token);
CREATE INDEX orders_user_idx ON orders (user_id, created_at DESC);
CREATE INDEX orders_email_idx ON orders (lower(email));
CREATE INDEX orders_status_idx ON orders (status, created_at DESC);
CREATE INDEX orders_expiry_idx ON orders (payment_due_at) WHERE status = 'PENDING_PAYMENT';

CREATE TABLE order_items (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id    bigint        NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    book_id     bigint        REFERENCES books (id) ON DELETE SET NULL,
    title       text          NOT NULL,
    language    text,
    quantity    int           NOT NULL,
    unit_price  numeric(12,2) NOT NULL,
    vat_rate    numeric(5,2)  NOT NULL,
    fixed_price boolean       NOT NULL DEFAULT false,
    line_total  numeric(12,2) NOT NULL,
    line_vat    numeric(12,2) NOT NULL,
    CONSTRAINT order_items_quantity_check CHECK (quantity > 0),
    CONSTRAINT order_items_amounts_check CHECK (unit_price >= 0 AND line_total >= 0 AND line_vat >= 0),
    CONSTRAINT order_items_vat_check CHECK (vat_rate >= 0 AND vat_rate <= 100)
);
CREATE INDEX order_items_order_idx ON order_items (order_id);
CREATE INDEX order_items_book_idx ON order_items (book_id);

CREATE TABLE payments (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id            bigint        NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    provider            text          NOT NULL,
    provider_payment_id text          NOT NULL,
    status              text          NOT NULL DEFAULT 'OPEN',
    amount              numeric(12,2) NOT NULL,
    currency            text          NOT NULL DEFAULT 'EUR',
    method              text,
    checkout_url        text,
    failure_reason      text,
    created_at          timestamptz   NOT NULL DEFAULT now(),
    updated_at          timestamptz   NOT NULL DEFAULT now(),
    paid_at             timestamptz,
    CONSTRAINT payments_status_check CHECK (status IN
        ('OPEN', 'PENDING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED', 'REFUNDED')),
    CONSTRAINT payments_amount_check CHECK (amount >= 0)
);
CREATE UNIQUE INDEX payments_provider_id_unique ON payments (provider, provider_payment_id);
CREATE INDEX payments_order_idx ON payments (order_id, created_at DESC);

CREATE TABLE stock_movements (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id    bigint      NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    quantity   int         NOT NULL,
    reason     text        NOT NULL,
    order_id   bigint      REFERENCES orders (id) ON DELETE SET NULL,
    note       text,
    created_by bigint      REFERENCES users (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT stock_movements_reason_check CHECK (reason IN
        ('PRINT_RUN', 'SALE', 'RETURN', 'CORRECTION', 'DAMAGE', 'GIFT', 'INITIAL')),
    CONSTRAINT stock_movements_quantity_check CHECK (quantity <> 0)
);
CREATE INDEX stock_movements_book_idx ON stock_movements (book_id, created_at DESC);

CREATE TABLE discount_codes (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code       text         NOT NULL,
    percentage numeric(5,2) NOT NULL,
    starts_on  date,
    ends_on    date,
    max_uses   int,
    used_count int          NOT NULL DEFAULT 0,
    active     boolean      NOT NULL DEFAULT true,
    created_at timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT discount_percentage_check CHECK (percentage > 0 AND percentage <= 100),
    CONSTRAINT discount_uses_check CHECK (max_uses IS NULL OR max_uses > 0),
    CONSTRAINT discount_period_check CHECK (ends_on IS NULL OR starts_on IS NULL OR ends_on >= starts_on)
);
CREATE UNIQUE INDEX discount_codes_code_unique ON discount_codes (upper(code));

CREATE TABLE shipping_rates (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    zone             text          NOT NULL,
    countries        text[]        NOT NULL DEFAULT '{}',
    max_weight_grams int           NOT NULL,
    amount           numeric(12,2) NOT NULL,
    delivery_days    text,
    to_confirm       boolean       NOT NULL DEFAULT true,
    sort_order       int           NOT NULL DEFAULT 0,
    CONSTRAINT shipping_amount_check CHECK (amount >= 0),
    CONSTRAINT shipping_weight_check CHECK (max_weight_grams > 0)
);
CREATE UNIQUE INDEX shipping_rates_zone_weight ON shipping_rates (zone, max_weight_grams);

CREATE TABLE withdrawals (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id     bigint      NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    email        text        NOT NULL,
    reason       text,
    confirmed_at timestamptz NOT NULL DEFAULT now(),
    handled_at   timestamptz,
    handled_by   bigint      REFERENCES users (id) ON DELETE SET NULL,
    note         text,
    created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX withdrawals_order_idx ON withdrawals (order_id);
CREATE INDEX withdrawals_open_idx ON withdrawals (created_at DESC) WHERE handled_at IS NULL;

-- ---------------------------------------------------------------- publishing

CREATE TABLE manuscripts (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        text        NOT NULL,
    email       text        NOT NULL,
    phone       text,
    language    text        NOT NULL DEFAULT 'nl',
    title       text        NOT NULL,
    genre       text,
    summary     text,
    file_id     bigint      REFERENCES stored_files (id) ON DELETE SET NULL,
    status      text        NOT NULL DEFAULT 'RECEIVED',
    consent_at  timestamptz NOT NULL DEFAULT now(),
    note        text,
    handled_at  timestamptz,
    handled_by  bigint      REFERENCES users (id) ON DELETE SET NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT manuscripts_status_check CHECK (status IN ('RECEIVED', 'IN_REVIEW', 'ACCEPTED', 'DECLINED'))
);
CREATE INDEX manuscripts_status_idx ON manuscripts (status, created_at DESC);

CREATE TABLE projects (
    id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    author_id            bigint      NOT NULL REFERENCES authors (id) ON DELETE CASCADE,
    book_id              bigint      REFERENCES books (id) ON DELETE SET NULL,
    manuscript_id        bigint      REFERENCES manuscripts (id) ON DELETE SET NULL,
    title                text        NOT NULL,
    language             text        NOT NULL DEFAULT 'nl',
    phase                text        NOT NULL DEFAULT 'INTAKE',
    phase_changed_at     timestamptz NOT NULL DEFAULT now(),
    approval_asked_at    timestamptz,
    approved_at          timestamptz,
    changes_asked_at     timestamptz,
    internal_note        text,
    expected_publication date,
    created_at           timestamptz NOT NULL DEFAULT now(),
    updated_at           timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT projects_phase_check CHECK (phase IN
        ('INTAKE', 'EDITING', 'DESIGN', 'AUTHOR_APPROVAL', 'PRINTING', 'PUBLICATION'))
);
CREATE INDEX projects_author_idx ON projects (author_id, updated_at DESC);
CREATE INDEX projects_phase_idx ON projects (phase, updated_at DESC);
CREATE INDEX projects_book_idx ON projects (book_id);

CREATE TABLE project_events (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id    bigint      NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    kind          text        NOT NULL,
    from_phase    text,
    to_phase      text,
    note          text,
    internal_note text,
    created_by    bigint      REFERENCES users (id) ON DELETE SET NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT project_events_kind_check CHECK (kind IN
        ('PHASE_CHANGE', 'APPROVAL', 'CHANGES_ASKED', 'NOTE', 'PRINT_OVERRIDE'))
);
CREATE INDEX project_events_project_idx ON project_events (project_id, created_at DESC);

CREATE TABLE documents (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id        bigint      REFERENCES projects (id) ON DELETE CASCADE,
    author_id         bigint      REFERENCES authors (id) ON DELETE CASCADE,
    file_id           bigint      NOT NULL REFERENCES stored_files (id) ON DELETE CASCADE,
    title             text        NOT NULL,
    kind              text        NOT NULL DEFAULT 'OTHER',
    visible_to_author boolean     NOT NULL DEFAULT false,
    created_by        bigint      REFERENCES users (id) ON DELETE SET NULL,
    created_at        timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT documents_kind_check CHECK (kind IN ('CONTRACT', 'INVOICE', 'PROOF', 'COVER', 'REPORT', 'OTHER')),
    CONSTRAINT documents_owner_check CHECK (project_id IS NOT NULL OR author_id IS NOT NULL)
);
CREATE INDEX documents_project_idx ON documents (project_id);
CREATE INDEX documents_author_idx ON documents (author_id);

CREATE TABLE notifications (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     bigint      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    type        text        NOT NULL,
    message_key text        NOT NULL,
    params      jsonb       NOT NULL DEFAULT '{}'::jsonb,
    project_id  bigint      REFERENCES projects (id) ON DELETE CASCADE,
    link        text,
    read_at     timestamptz,
    created_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT notifications_type_check CHECK (type IN
        ('PROJECT_PHASE', 'PROJECT_APPROVAL', 'DOCUMENT', 'ROYALTY', 'ORDER', 'GENERAL'))
);
CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);
CREATE INDEX notifications_unread_idx ON notifications (user_id) WHERE read_at IS NULL;

-- ---------------------------------------------------------------- finance

CREATE TABLE agreements (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    author_id       bigint        NOT NULL REFERENCES authors (id) ON DELETE CASCADE,
    book_id         bigint        NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    model           text          NOT NULL,
    share           numeric(5,2),
    amount_per_copy numeric(12,2),
    advance         numeric(12,2) NOT NULL DEFAULT 0,
    starts_on       date          NOT NULL,
    ends_on         date,
    note            text,
    created_by      bigint        REFERENCES users (id) ON DELETE SET NULL,
    created_at      timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT agreements_model_check CHECK (model IN
        ('PERCENT_OF_SALES', 'PERCENT_OF_PROFIT', 'FIXED_PER_COPY')),
    CONSTRAINT agreements_share_check CHECK (share IS NULL OR (share >= 0 AND share <= 100)),
    CONSTRAINT agreements_amount_check CHECK (amount_per_copy IS NULL OR amount_per_copy >= 0),
    CONSTRAINT agreements_advance_check CHECK (advance >= 0),
    CONSTRAINT agreements_period_check CHECK (ends_on IS NULL OR ends_on >= starts_on),
    CONSTRAINT agreements_terms_check CHECK (
        (model = 'FIXED_PER_COPY' AND amount_per_copy IS NOT NULL)
     OR (model <> 'FIXED_PER_COPY' AND share IS NOT NULL))
);
-- One active agreement per author and book.
CREATE UNIQUE INDEX agreements_one_active ON agreements (author_id, book_id) WHERE ends_on IS NULL;
CREATE INDEX agreements_book_idx ON agreements (book_id, starts_on);

CREATE TABLE costs (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id     bigint        REFERENCES books (id) ON DELETE CASCADE,
    project_id  bigint        REFERENCES projects (id) ON DELETE SET NULL,
    description text          NOT NULL,
    category    text          NOT NULL DEFAULT 'OTHER',
    amount      numeric(12,2) NOT NULL,
    vat_amount  numeric(12,2) NOT NULL DEFAULT 0,
    supplier    text,
    incurred_on date          NOT NULL,
    created_by  bigint        REFERENCES users (id) ON DELETE SET NULL,
    created_at  timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT costs_category_check CHECK (category IN
        ('EDITING', 'DESIGN', 'PRINTING', 'ISBN', 'PROMOTION', 'TRANSLATION', 'DISTRIBUTION', 'OTHER')),
    CONSTRAINT costs_amount_check CHECK (amount >= 0),
    CONSTRAINT costs_vat_check CHECK (vat_amount >= 0),
    CONSTRAINT costs_owner_check CHECK (book_id IS NOT NULL OR project_id IS NOT NULL)
);
CREATE INDEX costs_book_idx ON costs (book_id, incurred_on);
CREATE INDEX costs_project_idx ON costs (project_id);

-- The ledger of every copy sold, on any channel. Only added to: a correction is a new row,
-- so a refund is a row with a negative quantity and negative amounts.
CREATE TABLE sales (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id      bigint        NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    channel      text          NOT NULL DEFAULT 'WEBSHOP',
    order_id     bigint        REFERENCES orders (id) ON DELETE SET NULL,
    order_item_id bigint       REFERENCES order_items (id) ON DELETE SET NULL,
    sold_on      date          NOT NULL,
    quantity     int           NOT NULL,
    gross_amount numeric(12,2) NOT NULL,
    vat_amount   numeric(12,2) NOT NULL,
    net_amount   numeric(12,2) NOT NULL,
    correction   boolean       NOT NULL DEFAULT false,
    note         text,
    created_by   bigint        REFERENCES users (id) ON DELETE SET NULL,
    created_at   timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT sales_channel_check CHECK (channel IN ('WEBSHOP', 'BOOKSHOP', 'EVENT', 'OTHER')),
    CONSTRAINT sales_quantity_check CHECK (quantity <> 0),
    CONSTRAINT sales_sign_check CHECK (
        (correction AND quantity < 0 AND gross_amount <= 0 AND net_amount <= 0)
     OR (NOT correction AND quantity > 0 AND gross_amount >= 0 AND net_amount >= 0))
);
CREATE INDEX sales_book_date_idx ON sales (book_id, sold_on);
CREATE INDEX sales_order_idx ON sales (order_id);
CREATE INDEX sales_date_idx ON sales (sold_on);

CREATE TABLE royalty_payouts (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    author_id  bigint        NOT NULL REFERENCES authors (id) ON DELETE CASCADE,
    book_id    bigint        REFERENCES books (id) ON DELETE SET NULL,
    amount     numeric(12,2) NOT NULL,
    paid_on    date          NOT NULL,
    method     text,
    reference  text,
    note       text,
    created_by bigint        REFERENCES users (id) ON DELETE SET NULL,
    created_at timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT payouts_amount_check CHECK (amount > 0)
);
CREATE INDEX payouts_author_idx ON royalty_payouts (author_id, paid_on DESC);
CREATE INDEX payouts_book_idx ON royalty_payouts (book_id);

CREATE TABLE invoices (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    number              text          NOT NULL,
    year                int           NOT NULL,
    sequence            int           NOT NULL,
    type                text          NOT NULL DEFAULT 'SALE',
    status              text          NOT NULL DEFAULT 'DRAFT',
    author_id           bigint        REFERENCES authors (id) ON DELETE SET NULL,
    order_id            bigint        REFERENCES orders (id) ON DELETE SET NULL,
    customer_name       text          NOT NULL,
    customer_address    text,
    customer_email      text,
    issued_on           date          NOT NULL,
    due_on              date,
    subtotal            numeric(12,2) NOT NULL DEFAULT 0,
    vat_amount          numeric(12,2) NOT NULL DEFAULT 0,
    total               numeric(12,2) NOT NULL DEFAULT 0,
    paid_amount         numeric(12,2) NOT NULL DEFAULT 0,
    credit_of_invoice_id bigint       REFERENCES invoices (id) ON DELETE SET NULL,
    note                text,
    sent_at             timestamptz,
    paid_at             timestamptz,
    created_by          bigint        REFERENCES users (id) ON DELETE SET NULL,
    created_at          timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT invoices_type_check CHECK (type IN ('SALE', 'ROYALTY', 'CREDIT')),
    CONSTRAINT invoices_status_check CHECK (status IN ('DRAFT', 'SENT', 'PAID', 'CREDITED')),
    CONSTRAINT invoices_sequence_check CHECK (sequence > 0),
    CONSTRAINT invoices_due_check CHECK (due_on IS NULL OR due_on >= issued_on)
);
CREATE UNIQUE INDEX invoices_number_unique ON invoices (number);
CREATE UNIQUE INDEX invoices_sequence_unique ON invoices (year, sequence);
CREATE INDEX invoices_status_idx ON invoices (status, issued_on DESC);
CREATE INDEX invoices_author_idx ON invoices (author_id);

CREATE TABLE invoice_lines (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    invoice_id  bigint        NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
    description text          NOT NULL,
    quantity    numeric(12,2) NOT NULL DEFAULT 1,
    unit_price  numeric(12,2) NOT NULL,
    vat_rate    numeric(5,2)  NOT NULL DEFAULT 0,
    line_total  numeric(12,2) NOT NULL,
    line_vat    numeric(12,2) NOT NULL DEFAULT 0,
    sort_order  int           NOT NULL DEFAULT 0,
    CONSTRAINT invoice_lines_vat_check CHECK (vat_rate >= 0 AND vat_rate <= 100)
);
CREATE INDEX invoice_lines_invoice_idx ON invoice_lines (invoice_id);

-- ---------------------------------------------------------------- system

CREATE TABLE mail_outbox (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    to_address text        NOT NULL,
    subject    text        NOT NULL,
    body_text  text        NOT NULL,
    body_html  text,
    language   text        NOT NULL DEFAULT 'nl',
    template   text        NOT NULL,
    attempts   int         NOT NULL DEFAULT 0,
    last_error text,
    sent_at    timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT mail_outbox_attempts_check CHECK (attempts >= 0)
);
CREATE INDEX mail_outbox_pending_idx ON mail_outbox (created_at) WHERE sent_at IS NULL;

CREATE TABLE audit_log (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at            timestamptz NOT NULL DEFAULT now(),
    actor_user_id bigint      REFERENCES users (id) ON DELETE SET NULL,
    actor_email   text,
    action        text        NOT NULL,
    entity_type   text,
    entity_id     bigint,
    detail        jsonb       NOT NULL DEFAULT '{}'::jsonb,
    CONSTRAINT audit_log_action_check CHECK (length(action) BETWEEN 1 AND 100)
);
CREATE INDEX audit_log_at_idx ON audit_log (at DESC);
CREATE INDEX audit_log_action_idx ON audit_log (action, at DESC);
CREATE INDEX audit_log_actor_idx ON audit_log (actor_user_id, at DESC);
CREATE INDEX audit_log_entity_idx ON audit_log (entity_type, entity_id);
