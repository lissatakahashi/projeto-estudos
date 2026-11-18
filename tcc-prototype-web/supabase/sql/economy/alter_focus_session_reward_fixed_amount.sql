CREATE OR REPLACE FUNCTION public.award_focus_session_coins(
    p_focus_session_id UUID,
    p_planned_duration_seconds INTEGER
)
RETURNS TABLE (
    awarded BOOLEAN,
    awarded_amount INTEGER,
    new_balance INTEGER,
    transaction_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_reward CONSTANT INTEGER := 5;
    v_transaction_id UUID;
    v_new_balance INTEGER;
    v_session_owner UUID;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    SELECT "userId"
      INTO v_session_owner
      FROM public."pomodoroSessions"
     WHERE "sessionId" = p_focus_session_id
       AND "status" = 'completed'
     LIMIT 1;

    IF v_session_owner IS NULL OR v_session_owner <> v_user_id THEN
        RETURN QUERY SELECT FALSE, 0, COALESCE((SELECT "balance" FROM public.wallets WHERE "userId" = v_user_id), 0), NULL::UUID;
        RETURN;
    END IF;

    INSERT INTO public.wallets ("userId", "balance")
    VALUES (v_user_id, 0)
    ON CONFLICT ("userId") DO NOTHING;

    INSERT INTO public."walletTransactions" (
        "userId",
        "amount",
        "transactionType",
        "reason",
        "referenceType",
        "referenceId",
        "description"
    )
    VALUES (
        v_user_id,
        v_reward,
        'credit',
        'focus_session_completed',
        'pomodoro_session',
        p_focus_session_id::TEXT,
        'Recompensa por conclusao valida de sessao de foco.'
    )
    ON CONFLICT ON CONSTRAINT wallet_transactions_reference_unique DO NOTHING
    RETURNING "transactionId" INTO v_transaction_id;

    IF v_transaction_id IS NULL THEN
        SELECT "balance" INTO v_new_balance FROM public.wallets WHERE "userId" = v_user_id;
        RETURN QUERY SELECT FALSE, 0, COALESCE(v_new_balance, 0), NULL::UUID;
        RETURN;
    END IF;

    UPDATE public.wallets
       SET "balance" = "balance" + v_reward
     WHERE "userId" = v_user_id
     RETURNING "balance" INTO v_new_balance;

    RETURN QUERY SELECT TRUE, v_reward, COALESCE(v_new_balance, 0), v_transaction_id;
END;
$$;

REVOKE ALL ON FUNCTION public.award_focus_session_coins(UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.award_focus_session_coins(UUID, INTEGER) TO authenticated;
