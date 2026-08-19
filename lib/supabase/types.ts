// Hand-authored to match supabase/migrations/*.sql. Once a live Supabase
// project exists, regenerate with:
//   npx supabase gen types typescript --project-id <ref> > lib/supabase/types.ts
// and this file (and this comment) can be replaced wholesale.
//
// Shape (Tables/Views/Functions, and Relationships: [] per table) mirrors
// what that codegen produces -- @supabase/supabase-js's generic client
// requires exactly this structure to type-infer query results; anything
// less (e.g. missing Views/Functions) makes every query resolve to `never`.

export type UserRole = "landlord" | "tenant" | "vendor";

export type MaintenanceCategory =
  | "plumbing"
  | "electrical"
  | "hvac"
  | "appliance"
  | "pest_control"
  | "snow_ice_removal"
  | "landscaping"
  | "locks_security"
  | "general_handyman"
  | "other";

export type MaintenanceStatus =
  | "submitted"
  | "under_review"
  | "assigned"
  | "quote_pending"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled";

export type QuoteStatus = "pending" | "countered" | "accepted" | "rejected" | "withdrawn";
export type QuoteParty = "landlord" | "vendor";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: UserRole;
          full_name: string;
          phone: string | null;
          email: string;
          vendor_categories: MaintenanceCategory[] | null;
          vendor_business_name: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & {
          id: string;
          role: UserRole;
          full_name: string;
          email: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
        Relationships: [];
      };
      properties: {
        Row: {
          id: string;
          landlord_id: string;
          name: string;
          address_line1: string;
          address_line2: string | null;
          city: string;
          state: string;
          zip: string;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["properties"]["Row"]> & {
          landlord_id: string;
          name: string;
          address_line1: string;
          city: string;
          state: string;
          zip: string;
        };
        Update: Partial<Database["public"]["Tables"]["properties"]["Row"]>;
        Relationships: [];
      };
      property_notes: {
        Row: {
          property_id: string;
          notes: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["property_notes"]["Row"]> & {
          property_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["property_notes"]["Row"]>;
        Relationships: [];
      };
      units: {
        Row: {
          id: string;
          property_id: string;
          unit_label: string;
          bedrooms: number | null;
          bathrooms: number | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["units"]["Row"]> & {
          property_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["units"]["Row"]>;
        Relationships: [];
      };
      leases: {
        Row: {
          id: string;
          unit_id: string;
          tenant_id: string;
          start_date: string;
          end_date: string | null;
          monthly_rent_cents: number;
          status: string;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["leases"]["Row"]> & {
          unit_id: string;
          tenant_id: string;
          start_date: string;
          monthly_rent_cents: number;
        };
        Update: Partial<Database["public"]["Tables"]["leases"]["Row"]>;
        Relationships: [];
      };
      maintenance_requests: {
        Row: {
          id: string;
          unit_id: string;
          tenant_id: string;
          landlord_id: string;
          assigned_vendor_id: string | null;
          category: MaintenanceCategory;
          title: string;
          description: string;
          status: MaintenanceStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["maintenance_requests"]["Row"]> & {
          unit_id: string;
          tenant_id: string;
          landlord_id: string;
          category: MaintenanceCategory;
          title: string;
          description: string;
        };
        Update: Partial<Database["public"]["Tables"]["maintenance_requests"]["Row"]>;
        Relationships: [];
      };
      maintenance_attachments: {
        Row: {
          id: string;
          maintenance_request_id: string;
          uploaded_by: string;
          storage_path: string;
          file_name: string;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["maintenance_attachments"]["Row"]> & {
          maintenance_request_id: string;
          uploaded_by: string;
          storage_path: string;
          file_name: string;
        };
        Update: Partial<Database["public"]["Tables"]["maintenance_attachments"]["Row"]>;
        Relationships: [];
      };
      quotes: {
        Row: {
          id: string;
          maintenance_request_id: string;
          vendor_id: string;
          amount_cents: number;
          notes: string | null;
          status: QuoteStatus;
          proposed_by: QuoteParty;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["quotes"]["Row"]> & {
          maintenance_request_id: string;
          vendor_id: string;
          amount_cents: number;
        };
        Update: Partial<Database["public"]["Tables"]["quotes"]["Row"]>;
        Relationships: [];
      };
      chat_threads: {
        Row: { id: string; maintenance_request_id: string | null; created_at: string };
        Insert: Partial<Database["public"]["Tables"]["chat_threads"]["Row"]>;
        Update: Partial<Database["public"]["Tables"]["chat_threads"]["Row"]>;
        Relationships: [];
      };
      chat_thread_participants: {
        Row: { thread_id: string; profile_id: string };
        Insert: { thread_id: string; profile_id: string };
        Update: Partial<Database["public"]["Tables"]["chat_thread_participants"]["Row"]>;
        Relationships: [];
      };
      chat_messages: {
        Row: {
          id: string;
          thread_id: string;
          sender_id: string;
          body: string | null;
          storage_path: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["chat_messages"]["Row"]> & {
          thread_id: string;
          sender_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["chat_messages"]["Row"]>;
        Relationships: [];
      };
      documents: {
        Row: {
          id: string;
          lease_id: string | null;
          property_id: string | null;
          uploaded_by: string;
          doc_type: string;
          storage_path: string;
          file_name: string;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["documents"]["Row"]> & {
          uploaded_by: string;
          storage_path: string;
          file_name: string;
        };
        Update: Partial<Database["public"]["Tables"]["documents"]["Row"]>;
        Relationships: [];
      };
      landlord_vendors: {
        Row: { landlord_id: string; vendor_id: string; created_at: string };
        Insert: { landlord_id: string; vendor_id: string };
        Update: Partial<Database["public"]["Tables"]["landlord_vendors"]["Row"]>;
        Relationships: [];
      };
      stripe_accounts: {
        Row: {
          id: string;
          profile_id: string;
          stripe_account_id: string;
          payouts_enabled: boolean;
          details_submitted: boolean;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["stripe_accounts"]["Row"]> & {
          profile_id: string;
          stripe_account_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["stripe_accounts"]["Row"]>;
        Relationships: [];
      };
      rent_payments: {
        Row: {
          id: string;
          lease_id: string;
          tenant_id: string;
          landlord_id: string;
          amount_cents: number;
          application_fee_cents: number;
          stripe_payment_intent_id: string;
          status: string;
          period: string;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["rent_payments"]["Row"]> & {
          lease_id: string;
          tenant_id: string;
          landlord_id: string;
          amount_cents: number;
          stripe_payment_intent_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["rent_payments"]["Row"]>;
        Relationships: [];
      };
      vendor_payouts: {
        Row: {
          id: string;
          maintenance_request_id: string;
          quote_id: string;
          landlord_id: string;
          vendor_id: string;
          amount_cents: number;
          stripe_transfer_id: string | null;
          status: string;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["vendor_payouts"]["Row"]> & {
          maintenance_request_id: string;
          quote_id: string;
          landlord_id: string;
          vendor_id: string;
          amount_cents: number;
        };
        Update: Partial<Database["public"]["Tables"]["vendor_payouts"]["Row"]>;
        Relationships: [];
      };
      landlord_withdrawals: {
        Row: {
          id: string;
          landlord_id: string;
          amount_cents: number;
          stripe_transfer_id: string | null;
          status: string;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["landlord_withdrawals"]["Row"]> & {
          landlord_id: string;
          amount_cents: number;
        };
        Update: Partial<Database["public"]["Tables"]["landlord_withdrawals"]["Row"]>;
        Relationships: [];
      };
      payment_requests: {
        Row: {
          id: string;
          maintenance_request_id: string;
          quote_id: string | null;
          requested_by: string;
          payer_id: string;
          payee_id: string;
          amount_cents: number;
          note: string | null;
          status: string;
          stripe_payment_intent_id: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["payment_requests"]["Row"]> & {
          maintenance_request_id: string;
          requested_by: string;
          payer_id: string;
          payee_id: string;
          amount_cents: number;
        };
        Update: Partial<Database["public"]["Tables"]["payment_requests"]["Row"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      attach_payment_request_intent: {
        Args: { p_payment_request_id: string; p_intent_id: string };
        Returns: void;
      };
    };
    Enums: {
      user_role: UserRole;
      maintenance_category: MaintenanceCategory;
      maintenance_status: MaintenanceStatus;
      quote_status: QuoteStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
