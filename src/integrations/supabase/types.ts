export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      match_deaths: {
        Row: {
          created_at: string
          id: number
          killer: string | null
          match_key: string
          victim: string
        }
        Insert: {
          created_at?: string
          id?: never
          killer?: string | null
          match_key: string
          victim: string
        }
        Update: {
          created_at?: string
          id?: never
          killer?: string | null
          match_key?: string
          victim?: string
        }
        Relationships: []
      }
      match_kills: {
        Row: {
          created_at: string
          id: number
          killer: string
          match_key: string
        }
        Insert: {
          created_at?: string
          id?: never
          killer: string
          match_key: string
        }
        Update: {
          created_at?: string
          id?: never
          killer?: string
          match_key?: string
        }
        Relationships: []
      }
      match_wins: {
        Row: {
          created_at: string
          match_key: string
          winner: string
        }
        Insert: {
          created_at?: string
          match_key: string
          winner: string
        }
        Update: {
          created_at?: string
          match_key?: string
          winner?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          assists: number
          attachments: Json
          coins: number
          created_at: string
          damage_dealt: number
          deaths: number
          display_name: string
          equipped: string
          gadget: string
          id: string
          kills: number
          last_reward_at: string | null
          loadout: Json
          owned: string[]
          username: string
          xp: number
        }
        Insert: {
          assists?: number
          attachments?: Json
          coins?: number
          created_at?: string
          damage_dealt?: number
          deaths?: number
          display_name: string
          equipped?: string
          gadget?: string
          id: string
          kills?: number
          last_reward_at?: string | null
          loadout?: Json
          owned?: string[]
          username: string
          xp?: number
        }
        Update: {
          assists?: number
          attachments?: Json
          coins?: number
          created_at?: string
          damage_dealt?: number
          deaths?: number
          display_name?: string
          equipped?: string
          gadget?: string
          id?: string
          kills?: number
          last_reward_at?: string | null
          loadout?: Json
          owned?: string[]
          username?: string
          xp?: number
        }
        Relationships: []
      }
      rooms: {
        Row: {
          code: string
          created_at: string
          ends_at: string | null
          is_public: boolean
          map_id: string
          players: number
          status: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          ends_at?: string | null
          is_public?: boolean
          map_id?: string
          players?: number
          status?: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          ends_at?: string | null
          is_public?: boolean
          map_id?: string
          players?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_players: {
        Args: never
        Returns: {
          assists: number
          coins: number
          created_at: string
          damage_dealt: number
          deaths: number
          display_name: string
          id: string
          kills: number
          username: string
        }[]
      }
      admin_reset_stats: { Args: { _id: string }; Returns: undefined }
      admin_set_coins: {
        Args: { _coins: number; _id: string }
        Returns: undefined
      }
      attachment_unlock: { Args: { _id: string }; Returns: Json }
      award_match: {
        Args: { _kills: number; _won: boolean }
        Returns: {
          assists: number
          attachments: Json
          coins: number
          created_at: string
          damage_dealt: number
          deaths: number
          display_name: string
          equipped: string
          gadget: string
          id: string
          kills: number
          last_reward_at: string | null
          loadout: Json
          owned: string[]
          username: string
          xp: number
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      buy_skin: {
        Args: { _skin: string }
        Returns: {
          assists: number
          attachments: Json
          coins: number
          created_at: string
          damage_dealt: number
          deaths: number
          display_name: string
          equipped: string
          gadget: string
          id: string
          kills: number
          last_reward_at: string | null
          loadout: Json
          owned: string[]
          username: string
          xp: number
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_win: { Args: { _match: string }; Returns: boolean }
      credit_kill: { Args: { _match: string }; Returns: undefined }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: never; Returns: boolean }
      list_lobbies: {
        Args: never
        Returns: {
          code: string
          map_id: string
          players: number
          remaining: number
          status: string
        }[]
      }
      lobby_heartbeat: {
        Args: {
          _code: string
          _map: string
          _players: number
          _remaining: number
          _status: string
        }
        Returns: undefined
      }
      matchmake: { Args: never; Returns: string }
      player_level: { Args: { _xp: number }; Returns: number }
      report_death: {
        Args: { _damage: Json; _killer: string; _match: string }
        Returns: undefined
      }
      room_heartbeat: {
        Args: { _code: string; _players: number }
        Returns: undefined
      }
      save_attachments: {
        Args: { _att: Json }
        Returns: {
          assists: number
          attachments: Json
          coins: number
          created_at: string
          damage_dealt: number
          deaths: number
          display_name: string
          equipped: string
          gadget: string
          id: string
          kills: number
          last_reward_at: string | null
          loadout: Json
          owned: string[]
          username: string
          xp: number
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_player: {
        Args: {
          _display_name: string
          _equipped: string
          _gadget: string
          _loadout: Json
        }
        Returns: {
          assists: number
          attachments: Json
          coins: number
          created_at: string
          damage_dealt: number
          deaths: number
          display_name: string
          equipped: string
          gadget: string
          id: string
          kills: number
          last_reward_at: string | null
          loadout: Json
          owned: string[]
          username: string
          xp: number
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      skin_price: { Args: { _id: string }; Returns: number }
      skin_unlock_level: { Args: { _id: string }; Returns: number }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
