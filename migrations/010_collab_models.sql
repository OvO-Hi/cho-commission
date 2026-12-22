-- =====================================================================
-- 010_collab_models.sql
--
-- 2026-12 추가 기능 2단계: 협업 작가 / 모델 판매 / 모델 이용 규약 / 구매 안내 문구.
--
-- 이 프로젝트는 운영 사이트와 포트폴리오 사이트(pf_ 테이블, portfolio 버킷)가 함께 쓰는
-- 운영 DB 다. 이 파일은 새 테이블, 새 버킷, 새 정책만 추가한다.
--   - 기존 테이블 구조 변경: commissions 에 nullable 컬럼 collab_artists 1개 추가만 (예외 1건).
--   - 기존 테이블 데이터: 수정, 삭제 없음. settings 에 새 key 의 row 만 추가 (기존 row 손대지 않음).
--     notices / copyright_* 는 모델 이용 규약 시드를 위해 SELECT 만 한다.
--   - 기존 버킷 / 정책: 손대지 않음. storage.buckets 의 'samples' 는 용량, 형식 제한 복사를 위해 SELECT 만.
--   - 기존 함수: set_updated_at() (001 에서 생성) 을 트리거에서 사용만 한다. 재정의하지 않는다.
--
-- 새 테이블
--   1) collab_artists               협업 작가. row-per-language + translation_key (notices 와 같은 패턴)
--   2) sale_models                  판매 모델. row-per-language + translation_key
--   3) model_term_notices           모델 이용 규약의 공지 목록 (notices 의 section='notice' 와 같은 리치 HTML 1행/언어)
--   4) model_copyright_rules        모델 이용 규약 표의 행   (copyright_rules 와 같은 컬럼)
--   5) model_copyright_columns      모델 이용 규약 표의 열   (copyright_columns 와 같은 컬럼)
--   6) model_copyright_rule_values  모델 이용 규약 표의 셀   (copyright_rule_values 와 같은 컬럼)
--   구매 안내 문구는 기존 settings 의 key/value/language 방식을 따른다 (새 key 4개, 언어별 row).
--
-- 새 버킷
--   sale-models (공개). 용량, 형식 제한은 기존 'samples' 버킷 설정을 그대로 복사.
--
-- 안전 원칙
--   1) 재실행 안전: CREATE TABLE IF NOT EXISTS, ADD COLUMN IF NOT EXISTS,
--      DROP POLICY IF EXISTS 후 CREATE, 시드는 ON CONFLICT DO NOTHING 또는 WHERE NOT EXISTS.
--   2) 시드는 LIKE 패턴 매칭을 쓰지 않는다. 값은 명시적으로, 매칭은 = 로만.
--   3) 한 트랜잭션.
--
-- RLS (기존 패턴: 공개 SELECT + "auth.role() = 'authenticated'" 의 ALL)
--   공개 읽기는 공개 대상 row 만 (is_published = true). 로그인한 관리자는 ALL 정책으로 전부 읽고 쓴다.
--
-- 실행
--   Supabase 콘솔 → SQL Editor 에 전체 붙여넣어 실행. 맨 끝 SELECT 결과로 row 수를 확인.
-- =====================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- 1) collab_artists — 협업 작가
--    언어별 row. 같은 작가의 ko/en/jp row 는 translation_key 를 공유한다.
--    discount_type / link_url / order_num / is_published 는 언어 공통 값이라 어드민이 저장할 때
--    같은 translation_key 의 모든 row 에 맞춰 쓴다.
--    discount_value: percent 면 % 숫자 (세 언어 같은 값), fixed 면 그 row 언어 통화의 금액.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS collab_artists (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  translation_key  uuid NOT NULL,
  language         text NOT NULL CHECK (language IN ('ko', 'en', 'jp')),
  category         text NOT NULL DEFAULT '',
  title            text NOT NULL DEFAULT '',
  description      text NOT NULL DEFAULT '',
  discount_type    text NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value   integer NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  link_url         text,
  order_num        int  NOT NULL DEFAULT 0,
  is_published     boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT collab_artists_translation_key_language_key UNIQUE (translation_key, language),
  CONSTRAINT collab_artists_percent_range CHECK (discount_type <> 'percent' OR discount_value <= 100)
);

CREATE INDEX IF NOT EXISTS idx_collab_artists_lang_order
  ON collab_artists (language, order_num);

DROP TRIGGER IF EXISTS trg_collab_artists_updated_at ON collab_artists;
CREATE TRIGGER trg_collab_artists_updated_at
BEFORE UPDATE ON collab_artists
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------
-- 2) sale_models — 판매 모델
--    언어별 row (name, description, included_files, included_elements, price 가 언어별).
--    slug / status / thumbnail_url / image_urls / youtube_url / order_num / is_published 는 언어 공통.
--    상세 이미지는 순서 있는 공개 URL 배열 (commissions.image_urls 와 같은 방식).
--    포함 파일, 포함 요소는 한 줄에 한 항목인 여러 줄 텍스트.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sale_models (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  translation_key    uuid NOT NULL,
  language           text NOT NULL CHECK (language IN ('ko', 'en', 'jp')),
  slug               text NOT NULL,
  name               text NOT NULL DEFAULT '',
  description        text NOT NULL DEFAULT '',
  included_files     text NOT NULL DEFAULT '',
  included_elements  text NOT NULL DEFAULT '',
  price              integer NOT NULL DEFAULT 0 CHECK (price >= 0),
  status             text NOT NULL DEFAULT 'on_sale' CHECK (status IN ('on_sale', 'sold_out')),
  thumbnail_url      text,
  image_urls         text[] NOT NULL DEFAULT '{}',
  youtube_url        text,
  order_num          int  NOT NULL DEFAULT 0,
  is_published       boolean NOT NULL DEFAULT false,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sale_models_translation_key_language_key UNIQUE (translation_key, language),
  -- 같은 모델의 언어별 row 는 slug 를 공유한다. 다른 모델과는 겹치지 않게 (slug, language) 유일.
  CONSTRAINT sale_models_slug_language_key UNIQUE (slug, language)
);

CREATE INDEX IF NOT EXISTS idx_sale_models_lang_order
  ON sale_models (language, order_num);

DROP TRIGGER IF EXISTS trg_sale_models_updated_at ON sale_models;
CREATE TRIGGER trg_sale_models_updated_at
BEFORE UPDATE ON sale_models
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------
-- 3) model_term_notices — 모델 이용 규약의 공지 목록
--    notices(category='common', section='notice') 와 같은 모양: 언어별 1행, 리치 HTML(번호 목록).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS model_term_notices (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content          text NOT NULL DEFAULT '',
  language         text NOT NULL CHECK (language IN ('ko', 'en', 'jp')),
  translation_key  uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT model_term_notices_translation_key_language_key UNIQUE (translation_key, language),
  -- 언어당 1행.
  CONSTRAINT model_term_notices_language_key UNIQUE (language)
);

DROP TRIGGER IF EXISTS trg_model_term_notices_updated_at ON model_term_notices;
CREATE TRIGGER trg_model_term_notices_updated_at
BEFORE UPDATE ON model_term_notices
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------
-- 4~6) 모델 이용 규약 표 — copyright_rules / copyright_columns / copyright_rule_values 와 같은 컬럼.
--      source_id: 시드 때 복사해 온 원본 row 의 id (text). 셀 복사 매핑에만 쓰고, 어드민이 새로
--      추가한 행과 열은 NULL.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS model_copyright_rules (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label       text NOT NULL DEFAULT '',
  label_en    text,
  label_jp    text,
  order_num   int  NOT NULL DEFAULT 0,
  source_id   text UNIQUE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_model_copyright_rules_order
  ON model_copyright_rules (order_num);

DROP TRIGGER IF EXISTS trg_model_copyright_rules_updated_at ON model_copyright_rules;
CREATE TRIGGER trg_model_copyright_rules_updated_at
BEFORE UPDATE ON model_copyright_rules
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS model_copyright_columns (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  column_key  text UNIQUE,
  label_ko    text NOT NULL,
  label_en    text,
  label_jp    text,
  order_num   int  NOT NULL DEFAULT 0,
  source_id   text UNIQUE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_model_copyright_columns_order
  ON model_copyright_columns (order_num);

DROP TRIGGER IF EXISTS trg_model_copyright_columns_updated_at ON model_copyright_columns;
CREATE TRIGGER trg_model_copyright_columns_updated_at
BEFORE UPDATE ON model_copyright_columns
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS model_copyright_rule_values (
  rule_id    uuid    NOT NULL REFERENCES model_copyright_rules(id)   ON DELETE CASCADE,
  column_id  uuid    NOT NULL REFERENCES model_copyright_columns(id) ON DELETE CASCADE,
  checked    boolean NOT NULL DEFAULT false,
  PRIMARY KEY (rule_id, column_id)
);

CREATE INDEX IF NOT EXISTS idx_model_copyright_rule_values_rule
  ON model_copyright_rule_values (rule_id);

-- ---------------------------------------------------------------------
-- 7) commissions.collab_artists — 신청 시 선택한 협업 작가 스냅샷 (예외: 기존 테이블에 nullable 컬럼 1개)
--    형태: [{"title": "LB 작가님", "discount_type": "percent", "discount_value": 10, "language": "ko"}, ...]
--    선택이 없거나 기존 신청 건은 NULL. 기본값 없음, 제약 없음 → 기존 insert / select 영향 없음.
-- ---------------------------------------------------------------------
ALTER TABLE commissions
  ADD COLUMN IF NOT EXISTS collab_artists jsonb;

-- ---------------------------------------------------------------------
-- 8) RLS
-- ---------------------------------------------------------------------
ALTER TABLE collab_artists               ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_models                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_term_notices           ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_copyright_rules        ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_copyright_columns      ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_copyright_rule_values  ENABLE ROW LEVEL SECURITY;

-- collab_artists: 공개 작가만 공개 읽기
DROP POLICY IF EXISTS "Anyone can read published collab_artists" ON collab_artists;
CREATE POLICY "Anyone can read published collab_artists"
  ON collab_artists FOR SELECT
  USING (is_published = true);

DROP POLICY IF EXISTS "Auth can write collab_artists" ON collab_artists;
CREATE POLICY "Auth can write collab_artists"
  ON collab_artists FOR ALL
  USING (auth.role() = 'authenticated');

-- sale_models: 공개 모델만 공개 읽기
DROP POLICY IF EXISTS "Anyone can read published sale_models" ON sale_models;
CREATE POLICY "Anyone can read published sale_models"
  ON sale_models FOR SELECT
  USING (is_published = true);

DROP POLICY IF EXISTS "Auth can write sale_models" ON sale_models;
CREATE POLICY "Auth can write sale_models"
  ON sale_models FOR ALL
  USING (auth.role() = 'authenticated');

-- 이용 규약 (전부 공개 대상)
DROP POLICY IF EXISTS "Anyone can read model_term_notices" ON model_term_notices;
CREATE POLICY "Anyone can read model_term_notices"
  ON model_term_notices FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Auth can write model_term_notices" ON model_term_notices;
CREATE POLICY "Auth can write model_term_notices"
  ON model_term_notices FOR ALL
  USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Anyone can read model_copyright_rules" ON model_copyright_rules;
CREATE POLICY "Anyone can read model_copyright_rules"
  ON model_copyright_rules FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Auth can write model_copyright_rules" ON model_copyright_rules;
CREATE POLICY "Auth can write model_copyright_rules"
  ON model_copyright_rules FOR ALL
  USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Anyone can read model_copyright_columns" ON model_copyright_columns;
CREATE POLICY "Anyone can read model_copyright_columns"
  ON model_copyright_columns FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Auth can write model_copyright_columns" ON model_copyright_columns;
CREATE POLICY "Auth can write model_copyright_columns"
  ON model_copyright_columns FOR ALL
  USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Anyone can read model_copyright_rule_values" ON model_copyright_rule_values;
CREATE POLICY "Anyone can read model_copyright_rule_values"
  ON model_copyright_rule_values FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Auth can write model_copyright_rule_values" ON model_copyright_rule_values;
CREATE POLICY "Auth can write model_copyright_rule_values"
  ON model_copyright_rule_values FOR ALL
  USING (auth.role() = 'authenticated');

-- ---------------------------------------------------------------------
-- 9) 시드: 협업 작가 2명 × 3개 언어 (현재 목업과 같은 내용, en/jp 는 1단계 임시 번역)
--    translation_key 를 고정 uuid 로 명시 → ON CONFLICT (translation_key, language) 로 재실행 안전.
-- ---------------------------------------------------------------------
INSERT INTO collab_artists
  (translation_key, language, category, title, description, discount_type, discount_value, link_url, order_num, is_published)
VALUES
  ('3f6c1a52-0b7e-4d1a-9c55-2a7e0c4b1d01', 'ko', '디자인 협업', 'LB 작가님',
   'LB님에게 디자인 패키지를 맡기시고 일러스트 + 리깅을 맡기시면 할인해드립니다.',
   'percent', 10, 'https://x.com/lb_folio', 0, true),
  ('3f6c1a52-0b7e-4d1a-9c55-2a7e0c4b1d01', 'en', 'Design collaboration', 'LB',
   'Commission a design package from LB together with illustration + rigging here, and you get a discount.',
   'percent', 10, 'https://x.com/lb_folio', 0, true),
  ('3f6c1a52-0b7e-4d1a-9c55-2a7e0c4b1d01', 'jp', 'デザインコラボ', 'LB様',
   'LB様にデザインパッケージをご依頼のうえ、イラスト + リギングをご依頼いただくと割引いたします。',
   'percent', 10, 'https://x.com/lb_folio', 0, true),
  ('8a2d4e17-5c90-4b3f-a6e1-7d9b3f2c5e02', 'ko', '3D 배경 협업', '박루프 작가님',
   '박루프님에게 3D 배경을 맡기시고 일러스트 + 리깅을 맡기시면 할인해드립니다.',
   'fixed', 100000, 'https://artmug.kr/index.php?channel=view&uid=29423', 1, true),
  ('8a2d4e17-5c90-4b3f-a6e1-7d9b3f2c5e02', 'en', '3D background collaboration', 'Park Loop',
   'Commission a 3D background from Park Loop together with illustration + rigging here, and you get a discount.',
   'fixed', 70, 'https://artmug.kr/index.php?channel=view&uid=29423', 1, true),
  ('8a2d4e17-5c90-4b3f-a6e1-7d9b3f2c5e02', 'jp', '3D背景コラボ', 'パクループ様',
   'パクループ様に3D背景をご依頼のうえ、イラスト + リギングをご依頼いただくと割引いたします。',
   'fixed', 10000, 'https://artmug.kr/index.php?channel=view&uid=29423', 1, true)
ON CONFLICT ON CONSTRAINT collab_artists_translation_key_language_key DO NOTHING;

-- 판매 모델 시드는 넣지 않는다 (운영 DB 에 가짜 데이터를 남기지 않기 위해).

-- ---------------------------------------------------------------------
-- 10) 시드: 모델 이용 규약 = 현재 기존 공지사항 목록 + 저작권 범위 표 복사 (ko/en/jp 전부)
--     기존 테이블은 SELECT 만. 모델 테이블에 이미 값이 있으면 넣지 않는다.
-- ---------------------------------------------------------------------

-- 10-A) 공지 목록: notices 의 common / notice 섹션, 언어별 첫 row (공개 페이지의 1섹션 = 1행 정책과 같은 기준).
--       원본 translation_key 를 그대로 써서 ko/en/jp 묶음을 유지.
INSERT INTO model_term_notices (content, language, translation_key)
SELECT src.content, src.language, src.translation_key
FROM (
  SELECT DISTINCT ON (n.language)
    n.content, n.language, n.translation_key
  FROM notices n
  WHERE n.category = 'common'
    AND n.section = 'notice'
    AND n.language IN ('ko', 'en', 'jp')
  ORDER BY n.language, n.order_num, n.created_at
) src
WHERE NOT EXISTS (
  SELECT 1 FROM model_term_notices m WHERE m.language = src.language
);

-- 10-B) 표의 행. 모델 쪽 행이 하나도 없을 때만 복사.
INSERT INTO model_copyright_rules (label, label_en, label_jp, order_num, source_id)
SELECT r.label, r.label_en, r.label_jp, r.order_num, r.id::text
FROM copyright_rules r
WHERE NOT EXISTS (SELECT 1 FROM model_copyright_rules);

-- 10-C) 표의 열. 모델 쪽 열이 하나도 없을 때만 복사.
INSERT INTO model_copyright_columns (column_key, label_ko, label_en, label_jp, order_num, source_id)
SELECT c.column_key, c.label_ko, c.label_en, c.label_jp, c.order_num, c.id::text
FROM copyright_columns c
WHERE NOT EXISTS (SELECT 1 FROM model_copyright_columns);

-- 10-D) 셀. 모델 쪽 셀이 하나도 없을 때만, 원본 id(source_id) 로 행과 열을 이어서 복사.
INSERT INTO model_copyright_rule_values (rule_id, column_id, checked)
SELECT mr.id, mc.id, v.checked
FROM copyright_rule_values v
JOIN model_copyright_rules   mr ON mr.source_id = v.rule_id::text
JOIN model_copyright_columns mc ON mc.source_id = v.column_id::text
WHERE NOT EXISTS (SELECT 1 FROM model_copyright_rule_values)
ON CONFLICT (rule_id, column_id) DO NOTHING;

-- ---------------------------------------------------------------------
-- 11) 시드: 구매 안내 문구 (settings 에 새 key, 언어별 row). 기존 row 는 건드리지 않는다.
--     key 마다 고정 translation_key. (key, language) 가 이미 있으면 넣지 않는다.
-- ---------------------------------------------------------------------
INSERT INTO settings (key, value, language, translation_key)
SELECT v.key, v.value, v.language, v.translation_key::uuid
FROM (VALUES
  ('model_guide_title', 'ko', '모델 구매 안내', 'c1e5f0a3-4b2d-4e8f-9a17-6d3c2b1a0e11'),
  ('model_guide_title', 'en', 'Model Purchase Guide', 'c1e5f0a3-4b2d-4e8f-9a17-6d3c2b1a0e11'),
  ('model_guide_title', 'jp', 'モデル購入のご案内', 'c1e5f0a3-4b2d-4e8f-9a17-6d3c2b1a0e11'),

  ('model_guide_body1', 'ko', '해당 모델은 1인 한정 판매 모델로, 한 분에게만 판매되며 판매 완료 후 재판매되지 않습니다.', 'c1e5f0a3-4b2d-4e8f-9a17-6d3c2b1a0e12'),
  ('model_guide_body1', 'en', 'This model is a one-of-a-kind sale. It is sold to only one person and will not be resold after it is sold.', 'c1e5f0a3-4b2d-4e8f-9a17-6d3c2b1a0e12'),
  ('model_guide_body1', 'jp', 'こちらのモデルはお一人様限定の販売モデルです。お一人様にのみ販売し、販売完了後の再販はいたしません。', 'c1e5f0a3-4b2d-4e8f-9a17-6d3c2b1a0e12'),

  ('model_guide_body2', 'ko', '결제 방법은 개별 문의를 통해 안내해 드립니다. 구매를 원하신다면 아래 연락창구로 연락을 주시면 감사드리겠습니다.', 'c1e5f0a3-4b2d-4e8f-9a17-6d3c2b1a0e13'),
  ('model_guide_body2', 'en', 'Payment details are provided individually upon inquiry. If you would like to purchase, please reach out through the contact below.', 'c1e5f0a3-4b2d-4e8f-9a17-6d3c2b1a0e13'),
  ('model_guide_body2', 'jp', 'お支払い方法は個別のお問い合わせにてご案内いたします。ご購入をご希望の方は、下記の窓口までご連絡いただけますと幸いです。', 'c1e5f0a3-4b2d-4e8f-9a17-6d3c2b1a0e13'),

  ('model_guide_closing', 'ko', '모델에 관심을 가져주셔서 감사합니다!', 'c1e5f0a3-4b2d-4e8f-9a17-6d3c2b1a0e14'),
  ('model_guide_closing', 'en', 'Thank you for your interest in this model!', 'c1e5f0a3-4b2d-4e8f-9a17-6d3c2b1a0e14'),
  ('model_guide_closing', 'jp', 'モデルにご関心をお寄せいただき、ありがとうございます！', 'c1e5f0a3-4b2d-4e8f-9a17-6d3c2b1a0e14')
) AS v(key, language, value, translation_key)
WHERE NOT EXISTS (
  SELECT 1 FROM settings s WHERE s.key = v.key AND s.language = v.language
);

-- ---------------------------------------------------------------------
-- 12) 버킷: sale-models (공개). 용량, 형식 제한은 기존 'samples' 버킷과 같게 (SELECT 해서 복사).
--     'samples' 버킷을 못 찾으면 제한 없이 공개 버킷으로 만든다. 이미 있으면 그대로.
-- ---------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
SELECT 'sale-models', 'sale-models', true, b.file_size_limit, b.allowed_mime_types
FROM storage.buckets b
WHERE b.id = 'samples'
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('sale-models', 'sale-models', true)
ON CONFLICT (id) DO NOTHING;

-- 새 버킷 전용 정책 (bucket_id = 'sale-models' 로 한정, 기존 정책과 이름이 겹치지 않게).
DROP POLICY IF EXISTS "Anyone can read sale-models objects" ON storage.objects;
CREATE POLICY "Anyone can read sale-models objects"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'sale-models');

DROP POLICY IF EXISTS "Auth can upload sale-models objects" ON storage.objects;
CREATE POLICY "Auth can upload sale-models objects"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'sale-models' AND auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Auth can update sale-models objects" ON storage.objects;
CREATE POLICY "Auth can update sale-models objects"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'sale-models' AND auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Auth can delete sale-models objects" ON storage.objects;
CREATE POLICY "Auth can delete sale-models objects"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'sale-models' AND auth.role() = 'authenticated');

COMMIT;

-- ---------------------------------------------------------------------
-- 확인용: 새 테이블별 row 수와 추가 항목.
-- 기대: collab_artists 6 / sale_models 0 / model_term_notices 3 (원본 언어 수만큼) /
--       model_copyright_rules, _columns, _rule_values = 원본 copyright_* 와 같은 수 /
--       model_guide_settings 12 / commissions_collab_column 1 / sale_models_bucket 1
-- ---------------------------------------------------------------------
SELECT 'collab_artists' AS item, count(*) AS rows FROM collab_artists
UNION ALL SELECT 'sale_models', count(*) FROM sale_models
UNION ALL SELECT 'model_term_notices', count(*) FROM model_term_notices
UNION ALL SELECT 'model_copyright_rules', count(*) FROM model_copyright_rules
UNION ALL SELECT 'model_copyright_columns', count(*) FROM model_copyright_columns
UNION ALL SELECT 'model_copyright_rule_values', count(*) FROM model_copyright_rule_values
UNION ALL SELECT '(원본) copyright_rules', count(*) FROM copyright_rules
UNION ALL SELECT '(원본) copyright_columns', count(*) FROM copyright_columns
UNION ALL SELECT '(원본) copyright_rule_values', count(*) FROM copyright_rule_values
UNION ALL SELECT 'model_guide_settings', count(*) FROM settings
  WHERE key IN ('model_guide_title', 'model_guide_body1', 'model_guide_body2', 'model_guide_closing')
UNION ALL SELECT 'commissions_collab_column', count(*) FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'commissions' AND column_name = 'collab_artists'
UNION ALL SELECT 'sale_models_bucket', count(*) FROM storage.buckets WHERE id = 'sale-models';

-- =====================================================================
-- 롤백 (필요 시 수동)
--   BEGIN;
--   DROP POLICY IF EXISTS "Anyone can read sale-models objects" ON storage.objects;
--   DROP POLICY IF EXISTS "Auth can upload sale-models objects" ON storage.objects;
--   DROP POLICY IF EXISTS "Auth can update sale-models objects" ON storage.objects;
--   DROP POLICY IF EXISTS "Auth can delete sale-models objects" ON storage.objects;
--   -- 버킷은 비운 뒤 콘솔에서 삭제
--   DELETE FROM settings WHERE key IN ('model_guide_title','model_guide_body1','model_guide_body2','model_guide_closing');
--   ALTER TABLE commissions DROP COLUMN IF EXISTS collab_artists;
--   DROP TABLE IF EXISTS model_copyright_rule_values, model_copyright_columns, model_copyright_rules,
--     model_term_notices, sale_models, collab_artists;
--   COMMIT;
-- =====================================================================
