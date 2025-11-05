-- ============================================
-- 1. CLEAN UP (Drop everything to start fresh)
-- ============================================

DROP TRIGGER IF EXISTS enforce_max_meals ON meals;
DROP TRIGGER IF EXISTS update_meals_updated_at ON meals;
DROP FUNCTION IF EXISTS check_max_meals_per_user();
DROP FUNCTION IF EXISTS update_updated_at_column();
DROP TABLE IF EXISTS meals;

-- ============================================
-- 2. CREATE MEALS TABLE
-- ============================================

CREATE TABLE meals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(name) > 0),
    description TEXT,
    expiry_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- 3. CREATE INDEXES
-- ============================================

CREATE INDEX idx_meals_user_id ON meals(user_id);
CREATE INDEX idx_meals_created_at ON meals(created_at DESC);
CREATE INDEX idx_meals_expiry_date ON meals(expiry_date);

-- ============================================
-- 4. CREATE UPDATED_AT TRIGGER
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_meals_updated_at
    BEFORE UPDATE ON meals
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- 5. CREATE MAX MEALS LIMIT (400 per user)
-- ============================================

CREATE OR REPLACE FUNCTION check_max_meals_per_user()
RETURNS TRIGGER AS $$
DECLARE
    meal_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO meal_count
    FROM meals
    WHERE user_id = NEW.user_id;
    
    IF meal_count >= 400 THEN
        RAISE EXCEPTION 'Maximum meal limit reached (400 meals per user)';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_max_meals
    BEFORE INSERT ON meals
    FOR EACH ROW
    EXECUTE FUNCTION check_max_meals_per_user();

-- ============================================
-- 6. ENABLE ROW LEVEL SECURITY (CRITICAL!)
-- ============================================

ALTER TABLE meals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own meals"
    ON meals FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own meals"
    ON meals FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own meals"
    ON meals FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own meals"
    ON meals FOR DELETE
    USING (auth.uid() = user_id);
