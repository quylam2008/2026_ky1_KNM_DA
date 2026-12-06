-- Mua cây với giá do Edge Function truyền vào (bảng giá nằm trong shop.ts), để thêm cây mới không cần sửa SQL.
-- Chỉ service_role gọi được, nên người dùng không tự đặt giá.
CREATE OR REPLACE FUNCTION public.focust_purchase_plant_priced(p_user_id uuid, p_plant_id text, p_price integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_balance integer;
BEGIN
  IF p_price IS NULL OR p_price < 0 OR p_price > 100000 OR p_plant_id IS NULL OR length(p_plant_id) > 64 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_plant');
  END IF;

  INSERT INTO public.focust_wallets (user_id)
  VALUES (p_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT balance INTO current_balance
  FROM public.focust_wallets
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF EXISTS (
    SELECT 1 FROM public.focust_user_plants
    WHERE user_id = p_user_id AND plant_id = p_plant_id
  ) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_owned', 'balance', current_balance);
  END IF;

  IF current_balance < p_price THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'insufficient_funds', 'balance', current_balance);
  END IF;

  UPDATE public.focust_wallets
  SET balance = balance - p_price, updated_at = now()
  WHERE user_id = p_user_id
  RETURNING balance INTO current_balance;

  INSERT INTO public.focust_user_plants (user_id, plant_id)
  VALUES (p_user_id, p_plant_id);

  RETURN jsonb_build_object('ok', true, 'balance', current_balance, 'plant_id', p_plant_id);
END;
$$;

REVOKE ALL ON FUNCTION public.focust_purchase_plant_priced(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.focust_purchase_plant_priced(uuid, text, integer) TO service_role;
