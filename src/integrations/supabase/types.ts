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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      activity_alerts_sent: {
        Row: {
          dedupe_key: string
          id: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dedupe_key: string
          id?: string
          sent_at?: string
          user_id: string
        }
        Update: {
          dedupe_key?: string
          id?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      activity_locations: {
        Row: {
          created_at: string
          device: string | null
          id: string
          ip: string | null
          isp: string | null
          item_name: string
          kind: string
          lat: number | null
          lon: number | null
          place: string | null
          share_link_id: string | null
          user_id: string | null
          who: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device?: string | null
          id?: string
          ip?: string | null
          isp?: string | null
          item_name?: string
          kind: string
          lat?: number | null
          lon?: number | null
          place?: string | null
          share_link_id?: string | null
          user_id?: string | null
          who?: string
        }
        Update: {
          created_at?: string
          device?: string | null
          id?: string
          ip?: string | null
          isp?: string | null
          item_name?: string
          kind?: string
          lat?: number | null
          lon?: number | null
          place?: string | null
          share_link_id?: string | null
          user_id?: string | null
          who?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_locations_share_link_id_fkey"
            columns: ["share_link_id"]
            isOneToOne: false
            referencedRelation: "share_links"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_watchers: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          notify_email: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          notify_email: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          notify_email?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          company: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          interest: string
          message: string | null
          phone: string | null
          role_position: string | null
          status: string
          timezone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          interest: string
          message?: string | null
          phone?: string | null
          role_position?: string | null
          status?: string
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          interest?: string
          message?: string | null
          phone?: string | null
          role_position?: string | null
          status?: string
          timezone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      content_views: {
        Row: {
          content_type: string
          duration_seconds: number | null
          id: string
          item_id: string
          item_name: string
          user_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          content_type: string
          duration_seconds?: number | null
          id?: string
          item_id: string
          item_name?: string
          user_id: string
          viewed_at?: string
        }
        Update: {
          content_type?: string
          duration_seconds?: number | null
          id?: string
          item_id?: string
          item_name?: string
          user_id?: string
          viewed_at?: string
        }
        Relationships: []
      }
      email_signups: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          service_type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          name: string
          service_type?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          service_type?: string | null
        }
        Relationships: []
      }
      investor_document_access: {
        Row: {
          granted_at: string
          id: string
          is_folder: boolean
          item_id: string
          item_name: string
          profile_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          id?: string
          is_folder?: boolean
          item_id: string
          item_name?: string
          profile_id: string
          user_id: string
        }
        Update: {
          granted_at?: string
          id?: string
          is_folder?: boolean
          item_id?: string
          item_name?: string
          profile_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "investor_document_access_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "investor_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      investor_profile_access: {
        Row: {
          granted_at: string
          id: string
          profile_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          id?: string
          profile_id: string
          user_id: string
        }
        Update: {
          granted_at?: string
          id?: string
          profile_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "investor_profile_access_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "investor_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      investor_profiles: {
        Row: {
          created_at: string
          description: string | null
          drive_url: string | null
          id: string
          key: string
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          drive_url?: string | null
          id?: string
          key: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          drive_url?: string | null
          id?: string
          key?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      investor_video_access: {
        Row: {
          file_id: string
          granted_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          file_id: string
          granted_at?: string
          id?: string
          user_id: string
        }
        Update: {
          file_id?: string
          granted_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      investor_video_descriptions: {
        Row: {
          created_at: string
          description: string
          file_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          file_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          file_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      login_sessions: {
        Row: {
          created_at: string
          duration_seconds: number | null
          id: string
          login_at: string
          logout_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          login_at?: string
          logout_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          login_at?: string
          logout_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      page_access: {
        Row: {
          created_at: string
          id: string
          page_slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          page_slug: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          page_slug?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "page_access_page_slug_fkey"
            columns: ["page_slug"]
            isOneToOne: false
            referencedRelation: "pages"
            referencedColumns: ["slug"]
          },
        ]
      }
      page_views: {
        Row: {
          created_at: string
          duration_seconds: number | null
          entered_at: string
          id: string
          path: string
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          entered_at?: string
          id?: string
          path: string
          session_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          entered_at?: string
          id?: string
          path?: string
          session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "page_views_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "login_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      pages: {
        Row: {
          created_at: string
          slug: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          slug: string
          title: string
        }
        Update: {
          created_at?: string
          slug?: string
          title?: string
        }
        Relationships: []
      }
      portal_account_entries: {
        Row: {
          created_at: string
          enabled: boolean
          expires_at: string
          mode: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          expires_at?: string
          mode?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          expires_at?: string
          mode?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "portal_account_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      portal_entry_links: {
        Row: {
          created_at: string
          created_by: string | null
          emails: string[]
          enabled: boolean
          expires_at: string
          id: string
          mode: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          emails?: string[]
          enabled?: boolean
          expires_at?: string
          id?: string
          mode?: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          emails?: string[]
          enabled?: boolean
          expires_at?: string
          id?: string
          mode?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          invite_sent_at: string | null
          is_active: boolean
          must_change_password: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          invite_sent_at?: string | null
          is_active?: boolean
          must_change_password?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          invite_sent_at?: string | null
          is_active?: boolean
          must_change_password?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      project_page_access: {
        Row: {
          file_id: string
          granted_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          file_id: string
          granted_at?: string
          id?: string
          user_id: string
        }
        Update: {
          file_id?: string
          granted_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      project_page_descriptions: {
        Row: {
          created_at: string
          description: string
          file_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          file_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          file_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      sent_emails: {
        Row: {
          email: string
          id: string
          kind: string
          link: string | null
          sender: string | null
          sent_at: string
          sent_by: string | null
          subject: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          email: string
          id?: string
          kind: string
          link?: string | null
          sender?: string | null
          sent_at?: string
          sent_by?: string | null
          subject?: string | null
          user_id?: string | null
        }
        Update: {
          email?: string
          id?: string
          kind?: string
          link?: string | null
          sender?: string | null
          sent_at?: string
          sent_by?: string | null
          subject?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      share_link_views: {
        Row: {
          id: string
          link_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          link_id: string
          viewed_at?: string
        }
        Update: {
          id?: string
          link_id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "share_link_views_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "share_links"
            referencedColumns: ["id"]
          },
        ]
      }
      share_links: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          email_sent_at: string | null
          expires_at: string | null
          id: string
          item_id: string
          item_name: string
          item_type: string
          no_password: boolean
          password_hash: string
          profile_id: string | null
          recipient_email: string | null
          recipient_first_name: string | null
          recipient_last_name: string | null
          slug: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          email_sent_at?: string | null
          expires_at?: string | null
          id?: string
          item_id: string
          item_name?: string
          item_type: string
          no_password?: boolean
          password_hash: string
          profile_id?: string | null
          recipient_email?: string | null
          recipient_first_name?: string | null
          recipient_last_name?: string | null
          slug: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          email_sent_at?: string | null
          expires_at?: string | null
          id?: string
          item_id?: string
          item_name?: string
          item_type?: string
          no_password?: boolean
          password_hash?: string
          profile_id?: string | null
          recipient_email?: string | null
          recipient_first_name?: string | null
          recipient_last_name?: string | null
          slug?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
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
      cleanup_deleted_portal_account: {
        Args: { _email: string; _user_id: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      my_direct_links: {
        Args: { _target?: string }
        Returns: {
          expires_at: string
          item_name: string
          item_type: string
          no_password: boolean
          slug: string
        }[]
      }
      remove_selected_user_access: {
        Args: { _user_ids: string[] }
        Returns: number
      }
    }
    Enums: {
      app_role: "admin" | "user" | "investor" | "customer" | "video" | "project"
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
      app_role: ["admin", "user", "investor", "customer", "video", "project"],
    },
  },
} as const
