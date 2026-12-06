-- Trừ Xu cho thẻ đóng băng chuỗi, đổi phần thưởng, đồ trang trí vườn.
CREATE OR REPLACE FUNCTION public.focust_spend_coins(p_user_id uuid, p_amount integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_balance integer;
BEGIN
  IF p_amount < 1 OR p_amount > 100000 THEN
    RAISE EXCEPTION 'Invalid spend amount';
  END IF;

  UPDATE public.focust_wallets
  SET balance = balance - p_amount,
      updated_at = now()
  WHERE user_id = p_user_id AND balance >= p_amount
  RETURNING balance INTO current_balance;

  IF current_balance IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'insufficient_funds');
  END IF;
  RETURN jsonb_build_object('ok', true, 'balance', current_balance);
END;
$$;

REVOKE ALL ON FUNCTION public.focust_spend_coins(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.focust_spend_coins(uuid, integer) TO service_role;
