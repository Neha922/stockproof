CREATE TABLE roles (
  id SMALLINT PRIMARY KEY,
  code VARCHAR(30) NOT NULL UNIQUE
);
INSERT INTO roles VALUES (1,'BUSINESS_ADMIN'), (2,'MANAGER'), (3,'EMPLOYEE');
CREATE TABLE memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  business_id UUID NOT NULL REFERENCES businesses(id),
  role_id SMALLINT NOT NULL REFERENCES roles(id),
  UNIQUE (user_id, business_id)
);
