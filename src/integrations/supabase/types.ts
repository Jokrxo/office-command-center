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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      actions: {
        Row: {
          activity: string
          area: string | null
          completion_date: string | null
          created_at: string
          created_by: string | null
          department: string | null
          due_date: string | null
          id: string
          objective: string | null
          responsibility: string | null
          risk_rating: Database["public"]["Enums"]["priority_level"] | null
          status: Database["public"]["Enums"]["action_status"]
          updated_at: string
        }
        Insert: {
          activity: string
          area?: string | null
          completion_date?: string | null
          created_at?: string
          created_by?: string | null
          department?: string | null
          due_date?: string | null
          id?: string
          objective?: string | null
          responsibility?: string | null
          risk_rating?: Database["public"]["Enums"]["priority_level"] | null
          status?: Database["public"]["Enums"]["action_status"]
          updated_at?: string
        }
        Update: {
          activity?: string
          area?: string | null
          completion_date?: string | null
          created_at?: string
          created_by?: string | null
          department?: string | null
          due_date?: string | null
          id?: string
          objective?: string | null
          responsibility?: string | null
          risk_rating?: Database["public"]["Enums"]["priority_level"] | null
          status?: Database["public"]["Enums"]["action_status"]
          updated_at?: string
        }
        Relationships: []
      }
      attachments: {
        Row: {
          action_id: string | null
          created_at: string
          file_name: string
          id: string
          mime_type: string | null
          query_id: string | null
          size_bytes: number | null
          storage_path: string
          uploaded_by: string | null
          uploaded_by_email: string | null
        }
        Insert: {
          action_id?: string | null
          created_at?: string
          file_name: string
          id?: string
          mime_type?: string | null
          query_id?: string | null
          size_bytes?: number | null
          storage_path: string
          uploaded_by?: string | null
          uploaded_by_email?: string | null
        }
        Update: {
          action_id?: string | null
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          query_id?: string | null
          size_bytes?: number | null
          storage_path?: string
          uploaded_by?: string | null
          uploaded_by_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attachments_action_id_fkey"
            columns: ["action_id"]
            isOneToOne: false
            referencedRelation: "actions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_query_id_fkey"
            columns: ["query_id"]
            isOneToOne: false
            referencedRelation: "queries"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          id: string
          module: string
          new_value: Json | null
          old_value: Json | null
          record_id: string | null
          user_email: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          module: string
          new_value?: Json | null
          old_value?: Json | null
          record_id?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          module?: string
          new_value?: Json | null
          old_value?: Json | null
          record_id?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      budget_items: {
        Row: {
          allocated: number
          category: string
          created_at: string
          created_by: string | null
          department: string | null
          description: string | null
          id: string
          period: string
          spent: number
          updated_at: string
        }
        Insert: {
          allocated?: number
          category: string
          created_at?: string
          created_by?: string | null
          department?: string | null
          description?: string | null
          id?: string
          period: string
          spent?: number
          updated_at?: string
        }
        Update: {
          allocated?: number
          category?: string
          created_at?: string
          created_by?: string | null
          department?: string | null
          description?: string | null
          id?: string
          period?: string
          spent?: number
          updated_at?: string
        }
        Relationships: []
      }
      call_logs: {
        Row: {
          answered_by: string | null
          call_datetime: string
          call_sid: string | null
          call_status: string
          caller_name: string
          caller_number: string | null
          created_at: string
          direction: string
          duration_seconds: number | null
          ended_at: string | null
          id: string
          logged_by: string | null
          looking_for: string | null
          message: string | null
          recording_url: string | null
          remarks: string | null
          response_status: string
          to_number: string | null
          updated_at: string
        }
        Insert: {
          answered_by?: string | null
          call_datetime?: string
          call_sid?: string | null
          call_status?: string
          caller_name: string
          caller_number?: string | null
          created_at?: string
          direction?: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          logged_by?: string | null
          looking_for?: string | null
          message?: string | null
          recording_url?: string | null
          remarks?: string | null
          response_status?: string
          to_number?: string | null
          updated_at?: string
        }
        Update: {
          answered_by?: string | null
          call_datetime?: string
          call_sid?: string | null
          call_status?: string
          caller_name?: string
          caller_number?: string | null
          created_at?: string
          direction?: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          logged_by?: string | null
          looking_for?: string | null
          message?: string | null
          recording_url?: string | null
          remarks?: string | null
          response_status?: string
          to_number?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      chatbot_conversations: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          session_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          session_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          session_id?: string
        }
        Relationships: []
      }
      claims: {
        Row: {
          admin_authorised: boolean
          admin_authorised_at: string | null
          admin_authorised_by: string | null
          amount: number | null
          approved_on: string | null
          approver: string | null
          claim_type: string
          claimant: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          management_approved: boolean
          management_approved_at: string | null
          management_approved_by: string | null
          paid_on: string | null
          payment_due_date: string | null
          status: string
          submitted_on: string
          updated_at: string
        }
        Insert: {
          admin_authorised?: boolean
          admin_authorised_at?: string | null
          admin_authorised_by?: string | null
          amount?: number | null
          approved_on?: string | null
          approver?: string | null
          claim_type: string
          claimant: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          management_approved?: boolean
          management_approved_at?: string | null
          management_approved_by?: string | null
          paid_on?: string | null
          payment_due_date?: string | null
          status?: string
          submitted_on?: string
          updated_at?: string
        }
        Update: {
          admin_authorised?: boolean
          admin_authorised_at?: string | null
          admin_authorised_by?: string | null
          amount?: number | null
          approved_on?: string | null
          approver?: string | null
          claim_type?: string
          claimant?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          management_approved?: boolean
          management_approved_at?: string | null
          management_approved_by?: string | null
          paid_on?: string | null
          payment_due_date?: string | null
          status?: string
          submitted_on?: string
          updated_at?: string
        }
        Relationships: []
      }
      credentials: {
        Row: {
          category: string | null
          created_at: string
          created_by: string | null
          id: string
          last_rotated: string | null
          notes: string | null
          owner: string | null
          system_name: string
          updated_at: string
          username: string | null
        }
        Insert: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          last_rotated?: string | null
          notes?: string | null
          owner?: string | null
          system_name: string
          updated_at?: string
          username?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          last_rotated?: string | null
          notes?: string | null
          owner?: string | null
          system_name?: string
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      employees: {
        Row: {
          created_at: string
          created_by: string | null
          department: string | null
          email: string | null
          full_name: string
          id: string
          job_title: string | null
          manager: string | null
          phone: string | null
          start_date: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          department?: string | null
          email?: string | null
          full_name: string
          id?: string
          job_title?: string | null
          manager?: string | null
          phone?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          department?: string | null
          email?: string | null
          full_name?: string
          id?: string
          job_title?: string | null
          manager?: string | null
          phone?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      faq: {
        Row: {
          ai_generated: boolean
          answer: string
          category: string | null
          created_at: string
          created_by: string | null
          id: string
          published: boolean
          question: string
          source_ticket_id: string | null
          updated_at: string
          view_count: number
        }
        Insert: {
          ai_generated?: boolean
          answer: string
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          published?: boolean
          question: string
          source_ticket_id?: string | null
          updated_at?: string
          view_count?: number
        }
        Update: {
          ai_generated?: boolean
          answer?: string
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          published?: boolean
          question?: string
          source_ticket_id?: string | null
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "faq_source_ticket_id_fkey"
            columns: ["source_ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          created_at: string
          customer_email: string
          id: string
          rating: number
          resolution_quality: string | null
          suggestions: string | null
          ticket_id: string
        }
        Insert: {
          created_at?: string
          customer_email: string
          id?: string
          rating: number
          resolution_quality?: string | null
          suggestions?: string | null
          ticket_id: string
        }
        Update: {
          created_at?: string
          customer_email?: string
          id?: string
          rating?: number
          resolution_quality?: string | null
          suggestions?: string | null
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      flagships: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          next_milestone: string | null
          owner: string | null
          progress: number
          status: Database["public"]["Enums"]["generic_status"]
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          next_milestone?: string | null
          owner?: string | null
          progress?: number
          status?: Database["public"]["Enums"]["generic_status"]
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          next_milestone?: string | null
          owner?: string | null
          progress?: number
          status?: Database["public"]["Enums"]["generic_status"]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      ict_assets: {
        Row: {
          asset_tag: string
          asset_type: string
          assigned_to: string | null
          created_at: string
          created_by: string | null
          id: string
          model: string | null
          notes: string | null
          purchase_date: string | null
          serial_number: string | null
          status: string
          updated_at: string
          warranty_expires: string | null
        }
        Insert: {
          asset_tag: string
          asset_type: string
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          model?: string | null
          notes?: string | null
          purchase_date?: string | null
          serial_number?: string | null
          status?: string
          updated_at?: string
          warranty_expires?: string | null
        }
        Update: {
          asset_tag?: string
          asset_type?: string
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          model?: string | null
          notes?: string | null
          purchase_date?: string | null
          serial_number?: string | null
          status?: string
          updated_at?: string
          warranty_expires?: string | null
        }
        Relationships: []
      }
      meetings: {
        Row: {
          agenda: string | null
          attendees: string[] | null
          created_at: string
          created_by: string | null
          id: string
          location: string | null
          meeting_at: string
          minutes: string | null
          organizer: string | null
          status: Database["public"]["Enums"]["generic_status"]
          title: string
          updated_at: string
        }
        Insert: {
          agenda?: string | null
          attendees?: string[] | null
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string | null
          meeting_at: string
          minutes?: string | null
          organizer?: string | null
          status?: Database["public"]["Enums"]["generic_status"]
          title: string
          updated_at?: string
        }
        Update: {
          agenda?: string | null
          attendees?: string[] | null
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string | null
          meeting_at?: string
          minutes?: string | null
          organizer?: string | null
          status?: Database["public"]["Enums"]["generic_status"]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      objectives: {
        Row: {
          created_at: string
          created_by: string | null
          department: string | null
          description: string | null
          id: string
          owner: string | null
          progress: number
          status: Database["public"]["Enums"]["generic_status"]
          target_date: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          department?: string | null
          description?: string | null
          id?: string
          owner?: string | null
          progress?: number
          status?: Database["public"]["Enums"]["generic_status"]
          target_date?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          department?: string | null
          description?: string | null
          id?: string
          owner?: string | null
          progress?: number
          status?: Database["public"]["Enums"]["generic_status"]
          target_date?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      performance_entries: {
        Row: {
          actual: number
          created_at: string
          employee_name: string
          id: string
          metric_name: string
          notes: string | null
          period: string
          target: number
        }
        Insert: {
          actual?: number
          created_at?: string
          employee_name: string
          id?: string
          metric_name: string
          notes?: string | null
          period: string
          target?: number
        }
        Update: {
          actual?: number
          created_at?: string
          employee_name?: string
          id?: string
          metric_name?: string
          notes?: string | null
          period?: string
          target?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          whatsapp_number: string | null
        }
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          whatsapp_number?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      queries: {
        Row: {
          assigned_to: string | null
          category: string
          client_contact: string | null
          client_name: string
          created_at: string
          created_by: string | null
          description: string
          escalated: boolean
          id: string
          internal_notes: string | null
          priority: Database["public"]["Enums"]["priority_level"]
          query_number: number
          resolved_at: string | null
          status: Database["public"]["Enums"]["query_status"]
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          category: string
          client_contact?: string | null
          client_name: string
          created_at?: string
          created_by?: string | null
          description: string
          escalated?: boolean
          id?: string
          internal_notes?: string | null
          priority?: Database["public"]["Enums"]["priority_level"]
          query_number?: number
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["query_status"]
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          category?: string
          client_contact?: string | null
          client_name?: string
          created_at?: string
          created_by?: string | null
          description?: string
          escalated?: boolean
          id?: string
          internal_notes?: string | null
          priority?: Database["public"]["Enums"]["priority_level"]
          query_number?: number
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["query_status"]
          updated_at?: string
        }
        Relationships: []
      }
      query_comments: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          id: string
          query_id: string
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          query_id: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          query_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "query_comments_query_id_fkey"
            columns: ["query_id"]
            isOneToOne: false
            referencedRelation: "queries"
            referencedColumns: ["id"]
          },
        ]
      }
      registers: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          entry_date: string
          entry_title: string
          id: string
          reference_no: string | null
          register_name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          entry_date?: string
          entry_title: string
          id?: string
          reference_no?: string | null
          register_name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          entry_date?: string
          entry_title?: string
          id?: string
          reference_no?: string | null
          register_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      ticket_comments: {
        Row: {
          author_email: string | null
          author_id: string | null
          author_name: string | null
          body: string
          created_at: string
          id: string
          is_ai_suggested: boolean
          is_customer: boolean
          is_internal: boolean
          ticket_id: string
        }
        Insert: {
          author_email?: string | null
          author_id?: string | null
          author_name?: string | null
          body: string
          created_at?: string
          id?: string
          is_ai_suggested?: boolean
          is_customer?: boolean
          is_internal?: boolean
          ticket_id: string
        }
        Update: {
          author_email?: string | null
          author_id?: string | null
          author_name?: string | null
          body?: string
          created_at?: string
          id?: string
          is_ai_suggested?: boolean
          is_customer?: boolean
          is_internal?: boolean
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_comments_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_status_config: {
        Row: {
          description: string | null
          next_status: Database["public"]["Enums"]["ticket_status"] | null
          status: Database["public"]["Enums"]["ticket_status"]
          timeframe_hours: number
          updated_at: string
        }
        Insert: {
          description?: string | null
          next_status?: Database["public"]["Enums"]["ticket_status"] | null
          status: Database["public"]["Enums"]["ticket_status"]
          timeframe_hours: number
          updated_at?: string
        }
        Update: {
          description?: string | null
          next_status?: Database["public"]["Enums"]["ticket_status"] | null
          status?: Database["public"]["Enums"]["ticket_status"]
          timeframe_hours?: number
          updated_at?: string
        }
        Relationships: []
      }
      tickets: {
        Row: {
          access_token: string
          assigned_to: string | null
          assigned_to_email: string | null
          category: Database["public"]["Enums"]["ticket_category"]
          created_at: string
          customer_email: string
          customer_name: string
          customer_phone: string | null
          description: string
          escalated: boolean
          escalated_at: string | null
          id: string
          priority: Database["public"]["Enums"]["priority_level"]
          resolution_summary: string | null
          resolved_at: string | null
          sla_due_at: string | null
          source: string
          status: Database["public"]["Enums"]["ticket_status"]
          status_changed_at: string
          subject: string
          ticket_number: number
          updated_at: string
        }
        Insert: {
          access_token?: string
          assigned_to?: string | null
          assigned_to_email?: string | null
          category?: Database["public"]["Enums"]["ticket_category"]
          created_at?: string
          customer_email: string
          customer_name: string
          customer_phone?: string | null
          description: string
          escalated?: boolean
          escalated_at?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["priority_level"]
          resolution_summary?: string | null
          resolved_at?: string | null
          sla_due_at?: string | null
          source?: string
          status?: Database["public"]["Enums"]["ticket_status"]
          status_changed_at?: string
          subject: string
          ticket_number?: number
          updated_at?: string
        }
        Update: {
          access_token?: string
          assigned_to?: string | null
          assigned_to_email?: string | null
          category?: Database["public"]["Enums"]["ticket_category"]
          created_at?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string | null
          description?: string
          escalated?: boolean
          escalated_at?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["priority_level"]
          resolution_summary?: string | null
          resolved_at?: string | null
          sla_due_at?: string | null
          source?: string
          status?: Database["public"]["Enums"]["ticket_status"]
          status_changed_at?: string
          subject?: string
          ticket_number?: number
          updated_at?: string
        }
        Relationships: []
      }
      timesheets: {
        Row: {
          activity: string
          area_project: string | null
          client_product: string | null
          clock_in: string | null
          clock_out: string | null
          comments: string | null
          created_at: string
          created_by: string | null
          entry_date: string
          id: string
          objective: string | null
          staff_member: string
          status: string
          total_hours: number | null
          updated_at: string
        }
        Insert: {
          activity: string
          area_project?: string | null
          client_product?: string | null
          clock_in?: string | null
          clock_out?: string | null
          comments?: string | null
          created_at?: string
          created_by?: string | null
          entry_date?: string
          id?: string
          objective?: string | null
          staff_member: string
          status?: string
          total_hours?: number | null
          updated_at?: string
        }
        Update: {
          activity?: string
          area_project?: string | null
          client_product?: string | null
          clock_in?: string | null
          clock_out?: string | null
          comments?: string | null
          created_at?: string
          created_by?: string | null
          entry_date?: string
          id?: string
          objective?: string | null
          staff_member?: string
          status?: string
          total_hours?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      training: {
        Row: {
          certificate_url: string | null
          course: string
          created_at: string
          created_by: string | null
          employee: string
          expires_on: string | null
          id: string
          notes: string | null
          provider: string | null
          status: Database["public"]["Enums"]["generic_status"]
          training_date: string | null
          updated_at: string
        }
        Insert: {
          certificate_url?: string | null
          course: string
          created_at?: string
          created_by?: string | null
          employee: string
          expires_on?: string | null
          id?: string
          notes?: string | null
          provider?: string | null
          status?: Database["public"]["Enums"]["generic_status"]
          training_date?: string | null
          updated_at?: string
        }
        Update: {
          certificate_url?: string | null
          course?: string
          created_at?: string
          created_by?: string | null
          employee?: string
          expires_on?: string | null
          id?: string
          notes?: string | null
          provider?: string | null
          status?: Database["public"]["Enums"]["generic_status"]
          training_date?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      travel_claims: {
        Row: {
          admin_authorised: boolean
          admin_authorised_at: string | null
          admin_authorised_by: string | null
          amount: number | null
          authorised: boolean
          claim_date: string
          created_at: string
          created_by: string | null
          description: string | null
          destination: string
          distance_km: number | null
          id: string
          management_approved: boolean
          management_approved_at: string | null
          management_approved_by: string | null
          notes: string | null
          origin: string
          paid: boolean
          paid_on: string | null
          payment_due_date: string | null
          rate_per_km: number
          staff_member: string
          updated_at: string
        }
        Insert: {
          admin_authorised?: boolean
          admin_authorised_at?: string | null
          admin_authorised_by?: string | null
          amount?: number | null
          authorised?: boolean
          claim_date?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          destination: string
          distance_km?: number | null
          id?: string
          management_approved?: boolean
          management_approved_at?: string | null
          management_approved_by?: string | null
          notes?: string | null
          origin: string
          paid?: boolean
          paid_on?: string | null
          payment_due_date?: string | null
          rate_per_km?: number
          staff_member: string
          updated_at?: string
        }
        Update: {
          admin_authorised?: boolean
          admin_authorised_at?: string | null
          admin_authorised_by?: string | null
          amount?: number | null
          authorised?: boolean
          claim_date?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          destination?: string
          distance_km?: number | null
          id?: string
          management_approved?: boolean
          management_approved_at?: string | null
          management_approved_by?: string | null
          notes?: string | null
          origin?: string
          paid?: boolean
          paid_on?: string | null
          payment_due_date?: string | null
          rate_per_km?: number
          staff_member?: string
          updated_at?: string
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
      claim_payment_due: { Args: { _d: string }; Returns: string }
      get_ticket_agent_contact: {
        Args: { _token: string }
        Returns: {
          email: string
          full_name: string
          whatsapp_number: string
        }[]
      }
      get_ticket_by_token: {
        Args: { _token: string }
        Returns: {
          category: Database["public"]["Enums"]["ticket_category"]
          created_at: string
          customer_email: string
          customer_name: string
          description: string
          id: string
          priority: Database["public"]["Enums"]["priority_level"]
          resolution_summary: string
          resolved_at: string
          status: Database["public"]["Enums"]["ticket_status"]
          subject: string
          ticket_number: number
        }[]
      }
      get_ticket_comments_by_token: {
        Args: { _token: string }
        Returns: {
          author_name: string
          body: string
          created_at: string
          id: string
          is_customer: boolean
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      action_status: "not_started" | "in_progress" | "complete" | "on_hold"
      app_role: "admin" | "manager" | "staff"
      generic_status:
        | "draft"
        | "active"
        | "in_progress"
        | "on_hold"
        | "completed"
        | "cancelled"
      priority_level: "low" | "medium" | "high" | "critical"
      query_status:
        | "new"
        | "in_progress"
        | "waiting_on_client"
        | "resolved"
        | "closed"
      ticket_category:
        | "product"
        | "service"
        | "general"
        | "billing"
        | "technical"
      ticket_status: "new" | "in_progress" | "pending" | "resolved" | "closed"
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
      action_status: ["not_started", "in_progress", "complete", "on_hold"],
      app_role: ["admin", "manager", "staff"],
      generic_status: [
        "draft",
        "active",
        "in_progress",
        "on_hold",
        "completed",
        "cancelled",
      ],
      priority_level: ["low", "medium", "high", "critical"],
      query_status: [
        "new",
        "in_progress",
        "waiting_on_client",
        "resolved",
        "closed",
      ],
      ticket_category: [
        "product",
        "service",
        "general",
        "billing",
        "technical",
      ],
      ticket_status: ["new", "in_progress", "pending", "resolved", "closed"],
    },
  },
} as const
