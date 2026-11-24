import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export interface AdminState {
  session: Session | null
  isAdmin: boolean
}

export function useAdmin(): AdminState {
  const [session, setSession] = useState<Session | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  useEffect(() => {
    if (!supabase || !userId) {
      setIsAdmin(false)
      return
    }
    let cancelled = false
    supabase.from('admins').select('user_id').eq('user_id', userId).maybeSingle().then(({ data }) => {
      if (!cancelled) setIsAdmin(!!data)
    })
    return () => { cancelled = true }
  }, [userId])

  return { session, isAdmin }
}
