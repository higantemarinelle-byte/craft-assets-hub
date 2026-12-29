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
      booth_keys: {
        Row: {
          created_at: string | null
          id: string
          key_hash: string
          label: string
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          key_hash: string
          label: string
          revoked_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          key_hash?: string
          label?: string
          revoked_at?: string | null
        }
        Relationships: []
      }
      booth_shares: {
        Row: {
          bytes: number
          code: string
          content_type: string
          created_at: string
          event_name: string | null
          expires_at: string
          file_path: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          bytes: number
          code: string
          content_type: string
          created_at?: string
          event_name?: string | null
          expires_at?: string
          file_path: string
          kind: string
        }
        Update: {
          bytes?: number
          code?: string
          content_type?: string
          created_at?: string
          event_name?: string | null
          expires_at?: string
          file_path?: string
          kind?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          accent: string | null
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          accent?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          accent?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      cost_labor_rates: {
        Row: {
          activity: string
          created_at: string
          hourly_rate: number
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity: string
          created_at?: string
          hourly_rate: number
          id?: string
          updated_at?: string
        }
        Update: {
          activity?: string
          created_at?: string
          hourly_rate?: number
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      cost_materials: {
        Row: {
          buy_url: string | null
          created_at: string
          delivery_fee: number | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          pack_price: number
          packs_per_delivery: number | null
          supplier: string | null
          unit: string
          units_per_pack: number
          updated_at: string
          vendor_price: number | null
        }
        ComputedFields: never
        Insert: {
          buy_url?: string | null
          created_at?: string
          delivery_fee?: number | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          pack_price: number
          packs_per_delivery?: number | null
          supplier?: string | null
          unit: string
          units_per_pack: number
          updated_at?: string
          vendor_price?: number | null
        }
        Update: {
          buy_url?: string | null
          created_at?: string
          delivery_fee?: number | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          pack_price?: number
          packs_per_delivery?: number | null
          supplier?: string | null
          unit?: string
          units_per_pack?: number
          updated_at?: string
          vendor_price?: number | null
        }
        Relationships: []
      }
      cost_recipe_lines: {
        Row: {
          amount: number | null
          created_at: string
          id: string
          kind: string
          label: string | null
          labor_rate_id: string | null
          material_id: string | null
          minutes: number | null
          quantity: number | null
          recipe_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          id?: string
          kind: string
          label?: string | null
          labor_rate_id?: string | null
          material_id?: string | null
          minutes?: number | null
          quantity?: number | null
          recipe_id: string
          sort_order?: number
        }
        Update: {
          amount?: number | null
          created_at?: string
          id?: string
          kind?: string
          label?: string | null
          labor_rate_id?: string | null
          material_id?: string | null
          minutes?: number | null
          quantity?: number | null
          recipe_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "cost_recipe_lines_labor_rate_id_fkey"
            columns: ["labor_rate_id"]
            isOneToOne: false
            referencedRelation: "cost_labor_rates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_recipe_lines_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "cost_materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_recipe_lines_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "cost_recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_recipes: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cost_settings: {
        Row: {
          created_at: string
          expected_units_per_month: number
          fee_pct: number
          fixed_fee_per_order: number
          id: string
          min_margin_pct: number
          monthly_overhead: number
          singleton: boolean
          target_margin_pct: number
          updated_at: string
          updated_by: string | null
          vat_rate_pct: number
          vat_registered: boolean
          waste_pct: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expected_units_per_month?: number
          fee_pct?: number
          fixed_fee_per_order?: number
          id?: string
          min_margin_pct: number
          monthly_overhead?: number
          singleton?: boolean
          target_margin_pct: number
          updated_at?: string
          updated_by?: string | null
          vat_rate_pct?: number
          vat_registered?: boolean
          waste_pct?: number
        }
        Update: {
          created_at?: string
          expected_units_per_month?: number
          fee_pct?: number
          fixed_fee_per_order?: number
          id?: string
          min_margin_pct?: number
          monthly_overhead?: number
          singleton?: boolean
          target_margin_pct?: number
          updated_at?: string
          updated_by?: string | null
          vat_rate_pct?: number
          vat_registered?: boolean
          waste_pct?: number
        }
        Relationships: []
      }
      craft_asset_categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      craft_asset_folders: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          parent_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          parent_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "craft_asset_folders_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "craft_asset_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      craft_asset_usages: {
        Row: {
          asset_id: string
          created_at: string
          field_path: string
          id: string
          metadata: NonNullable<Json>
          source_id: string | null
          source_type: string
          updated_at: string
          usage_scope: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          created_at?: string
          field_path: string
          id?: string
          metadata?: NonNullable<Json>
          source_id?: string | null
          source_type: string
          updated_at?: string
          usage_scope: string
        }
        Update: {
          asset_id?: string
          created_at?: string
          field_path?: string
          id?: string
          metadata?: NonNullable<Json>
          source_id?: string | null
          source_type?: string
          updated_at?: string
          usage_scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "craft_asset_usages_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "craft_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      craft_assets: {
        Row: {
          alt_text: string | null
          bucket: string
          category_id: string | null
          created_at: string
          folder_id: string | null
          height: number | null
          id: string
          is_public: boolean
          mime_type: string
          name: string
          original_filename: string
          size_bytes: number | null
          status: string
          storage_path: string
          tags: string[]
          updated_at: string
          uploaded_by: string | null
          width: number | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          bucket: string
          category_id?: string | null
          created_at?: string
          folder_id?: string | null
          height?: number | null
          id?: string
          is_public?: boolean
          mime_type: string
          name: string
          original_filename: string
          size_bytes?: number | null
          status?: string
          storage_path: string
          tags?: string[]
          updated_at?: string
          uploaded_by?: string | null
          width?: number | null
        }
        Update: {
          alt_text?: string | null
          bucket?: string
          category_id?: string | null
          created_at?: string
          folder_id?: string | null
          height?: number | null
          id?: string
          is_public?: boolean
          mime_type?: string
          name?: string
          original_filename?: string
          size_bytes?: number | null
          status?: string
          storage_path?: string
          tags?: string[]
          updated_at?: string
          uploaded_by?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "craft_assets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "craft_asset_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "craft_assets_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "craft_asset_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_codes: {
        Row: {
          amount: number
          code: string
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          kind: Database["public"]["Enums"]["discount_kind"]
          max_uses: number | null
          uses: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          kind: Database["public"]["Enums"]["discount_kind"]
          max_uses?: number | null
          uses?: number
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["discount_kind"]
          max_uses?: number | null
          uses?: number
        }
        Relationships: []
      }
      event_quote_requests: {
        Row: {
          city: string
          created_at: string
          email: string
          event_date: string
          event_type: string
          expected_guests: number | null
          id: string
          internal_notes: string | null
          items: NonNullable<Json>
          name: string
          notes: string | null
          package: string | null
          phone: string
          prints: string[]
          reference: string | null
          service: string | null
          source_page: string | null
          start_time: string
          status: string
          theme: string | null
          venue: string
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          email: string
          event_date: string
          event_type: string
          expected_guests?: number | null
          id?: string
          internal_notes?: string | null
          items?: NonNullable<Json>
          name: string
          notes?: string | null
          package?: string | null
          phone: string
          prints?: string[]
          reference?: string | null
          service?: string | null
          source_page?: string | null
          start_time: string
          status?: string
          theme?: string | null
          venue: string
        }
        Update: {
          city?: string
          created_at?: string
          email?: string
          event_date?: string
          event_type?: string
          expected_guests?: number | null
          id?: string
          internal_notes?: string | null
          items?: NonNullable<Json>
          name?: string
          notes?: string | null
          package?: string | null
          phone?: string
          prints?: string[]
          reference?: string | null
          service?: string | null
          source_page?: string | null
          start_time?: string
          status?: string
          theme?: string | null
          venue?: string
        }
        Relationships: []
      }
      gang_sheet_pricing_rules: {
        Row: {
          base_price: number
          code: string
          created_at: string
          created_by: string | null
          currency: string
          effective_from: string | null
          fill_adjustment_type: string
          fill_adjustment_value: number
          fill_threshold_percent: number | null
          height_inches: number | null
          id: string
          is_active: boolean
          minimum_total: number
          name: string
          per_design_fee: number
          sort_order: number
          updated_at: string
          updated_by: string | null
          width_inches: number | null
        }
        ComputedFields: never
        Insert: {
          base_price?: number
          code: string
          created_at?: string
          created_by?: string | null
          currency?: string
          effective_from?: string | null
          fill_adjustment_type?: string
          fill_adjustment_value?: number
          fill_threshold_percent?: number | null
          height_inches?: number | null
          id?: string
          is_active?: boolean
          minimum_total?: number
          name: string
          per_design_fee?: number
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
          width_inches?: number | null
        }
        Update: {
          base_price?: number
          code?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          effective_from?: string | null
          fill_adjustment_type?: string
          fill_adjustment_value?: number
          fill_threshold_percent?: number | null
          height_inches?: number | null
          id?: string
          is_active?: boolean
          minimum_total?: number
          name?: string
          per_design_fee?: number
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
          width_inches?: number | null
        }
        Relationships: []
      }
      gang_sheet_uploads: {
        Row: {
          created_at: string
          id: string
          layout: NonNullable<Json>
          quoted_price: number | null
          sheet_size: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          layout?: NonNullable<Json>
          quoted_price?: number | null
          sheet_size: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          layout?: NonNullable<Json>
          quoted_price?: number | null
          sheet_size?: string
          user_id?: string | null
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          line_total: number
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          unit_price: number
          variant_id: string | null
          variant_label: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          line_total: number
          order_id: string
          product_id?: string | null
          product_name: string
          quantity: number
          unit_price: number
          variant_id?: string | null
          variant_label?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: number
          order_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          unit_price?: number
          variant_id?: string | null
          variant_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          discount: number
          discount_code: string | null
          email: string
          full_name: string | null
          id: string
          internal_notes: string | null
          notes: string | null
          order_number: string
          project_reference: string | null
          project_status: Database["public"]["Enums"]["project_status"]
          shipping_address: Json | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount?: number
          discount_code?: string | null
          email: string
          full_name?: string | null
          id?: string
          internal_notes?: string | null
          notes?: string | null
          order_number?: string
          project_reference?: string | null
          project_status?: Database["public"]["Enums"]["project_status"]
          shipping_address?: Json | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          discount?: number
          discount_code?: string | null
          email?: string
          full_name?: string | null
          id?: string
          internal_notes?: string | null
          notes?: string | null
          order_number?: string
          project_reference?: string | null
          project_status?: Database["public"]["Enums"]["project_status"]
          shipping_address?: Json | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      product_costing: {
        Row: {
          blank_material_id: string | null
          created_at: string
          id: string
          packaging_material_id: string | null
          packaging_quantity: number
          product_id: string
          updated_at: string
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          blank_material_id?: string | null
          created_at?: string
          id?: string
          packaging_material_id?: string | null
          packaging_quantity?: number
          product_id: string
          updated_at?: string
          variant_id?: string | null
        }
        Update: {
          blank_material_id?: string | null
          created_at?: string
          id?: string
          packaging_material_id?: string | null
          packaging_quantity?: number
          product_id?: string
          updated_at?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_costing_blank_material_id_fkey"
            columns: ["blank_material_id"]
            isOneToOne: false
            referencedRelation: "cost_materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_costing_packaging_material_id_fkey"
            columns: ["packaging_material_id"]
            isOneToOne: false
            referencedRelation: "cost_materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_costing_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_costing_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      product_costing_recipes: {
        Row: {
          created_at: string
          id: string
          product_costing_id: string
          quantity: number
          recipe_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_costing_id: string
          quantity?: number
          recipe_id: string
        }
        Update: {
          created_at?: string
          id?: string
          product_costing_id?: string
          quantity?: number
          recipe_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_costing_recipes_product_costing_id_fkey"
            columns: ["product_costing_id"]
            isOneToOne: false
            referencedRelation: "product_costing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_costing_recipes_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "cost_recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          color: string | null
          color_hex: string | null
          created_at: string
          id: string
          label: string
          price: number
          product_id: string
          size: string | null
          sort_order: number
          stock: number
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          color_hex?: string | null
          created_at?: string
          id?: string
          label: string
          price: number
          product_id: string
          size?: string | null
          sort_order?: number
          stock?: number
        }
        Update: {
          color?: string | null
          color_hex?: string | null
          created_at?: string
          id?: string
          label?: string
          price?: number
          product_id?: string
          size?: string | null
          sort_order?: number
          stock?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          base_price: number
          care_instructions: string | null
          category_id: string | null
          channel: string
          color_images: Json | null
          created_at: string
          description: string | null
          id: string
          images: string[]
          is_featured: boolean
          is_published: boolean
          name: string
          publish_at: string | null
          size_chart: Json | null
          size_chart_image: string | null
          slug: string
          sort_order: number
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_price?: number
          care_instructions?: string | null
          category_id?: string | null
          channel?: string
          color_images?: Json | null
          created_at?: string
          description?: string | null
          id?: string
          images?: string[]
          is_featured?: boolean
          is_published?: boolean
          name: string
          publish_at?: string | null
          size_chart?: Json | null
          size_chart_image?: string | null
          slug: string
          sort_order?: number
          tags?: string[]
          updated_at?: string
        }
        Update: {
          base_price?: number
          care_instructions?: string | null
          category_id?: string | null
          channel?: string
          color_images?: Json | null
          created_at?: string
          description?: string | null
          id?: string
          images?: string[]
          is_featured?: boolean
          is_published?: boolean
          name?: string
          publish_at?: string | null
          size_chart?: Json | null
          size_chart_image?: string | null
          slug?: string
          sort_order?: number
          tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      project_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          note: string | null
          order_id: string
          status: Database["public"]["Enums"]["project_status"]
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          order_id: string
          status: Database["public"]["Enums"]["project_status"]
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          order_id?: string
          status?: Database["public"]["Enums"]["project_status"]
        }
        Relationships: [
          {
            foreignKeyName: "project_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_requests: {
        Row: {
          created_at: string
          currency: string
          customer_email: string
          customer_name: string
          customer_phone: string | null
          design_count: number
          designs: NonNullable<Json>
          estimated_total: number
          fill_percent: number
          id: string
          notes: string | null
          pricing_snapshot: NonNullable<Json>
          quote_notes: string | null
          quoted_total: number | null
          reference: string | null
          sheet_code: string
          sheet_height_inches: number | null
          sheet_name: string
          sheet_width_inches: number | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          customer_email: string
          customer_name: string
          customer_phone?: string | null
          design_count?: number
          designs?: NonNullable<Json>
          estimated_total?: number
          fill_percent?: number
          id?: string
          notes?: string | null
          pricing_snapshot?: NonNullable<Json>
          quote_notes?: string | null
          quoted_total?: number | null
          reference?: string | null
          sheet_code: string
          sheet_height_inches?: number | null
          sheet_name: string
          sheet_width_inches?: number | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          currency?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string | null
          design_count?: number
          designs?: NonNullable<Json>
          estimated_total?: number
          fill_percent?: number
          id?: string
          notes?: string | null
          pricing_snapshot?: NonNullable<Json>
          quote_notes?: string | null
          quoted_total?: number | null
          reference?: string | null
          sheet_code?: string
          sheet_height_inches?: number | null
          sheet_name?: string
          sheet_width_inches?: number | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      shop_delivery_areas: {
        Row: {
          created_at: string
          days_text: string | null
          fee: number
          id: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days_text?: string | null
          fee?: number
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          days_text?: string | null
          fee?: number
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      shop_order_events: {
        Row: {
          changed_by: string | null
          created_at: string
          customer_emailed: boolean
          id: string
          note: string | null
          order_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          customer_emailed?: boolean
          id?: string
          note?: string | null
          order_id: string
          status: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          customer_emailed?: boolean
          id?: string
          note?: string | null
          order_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_order_items: {
        Row: {
          color: string | null
          created_at: string
          id: string
          line_total: number
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          size: string | null
          unit_price: number
          variant_id: string | null
          variant_label: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          line_total: number
          order_id: string
          product_id?: string | null
          product_name: string
          quantity: number
          size?: string | null
          unit_price: number
          variant_id?: string | null
          variant_label?: string | null
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          line_total?: number
          order_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          size?: string | null
          unit_price?: number
          variant_id?: string | null
          variant_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shop_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_orders: {
        Row: {
          address: Json | null
          courier: string | null
          created_at: string
          currency: string
          customer_name: string
          delivery_area_id: string | null
          delivery_area_name: string | null
          delivery_fee: number
          email: string
          fulfilment: string
          id: string
          internal_notes: string | null
          mobile: string
          paid_at: string | null
          payment_method: string | null
          payment_proof_path: string | null
          payment_reference: string | null
          payment_submitted_at: string | null
          privacy_consent_at: string
          reference: string | null
          status: string
          stock_released: boolean
          subtotal: number
          total: number
          tracking_number: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: Json | null
          courier?: string | null
          created_at?: string
          currency?: string
          customer_name: string
          delivery_area_id?: string | null
          delivery_area_name?: string | null
          delivery_fee?: number
          email: string
          fulfilment: string
          id?: string
          internal_notes?: string | null
          mobile: string
          paid_at?: string | null
          payment_method?: string | null
          payment_proof_path?: string | null
          payment_reference?: string | null
          payment_submitted_at?: string | null
          privacy_consent_at: string
          reference?: string | null
          status?: string
          stock_released?: boolean
          subtotal?: number
          total?: number
          tracking_number?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: Json | null
          courier?: string | null
          created_at?: string
          currency?: string
          customer_name?: string
          delivery_area_id?: string | null
          delivery_area_name?: string | null
          delivery_fee?: number
          email?: string
          fulfilment?: string
          id?: string
          internal_notes?: string | null
          mobile?: string
          paid_at?: string | null
          payment_method?: string | null
          payment_proof_path?: string | null
          payment_reference?: string | null
          payment_submitted_at?: string | null
          privacy_consent_at?: string
          reference?: string | null
          status?: string
          stock_released?: boolean
          subtotal?: number
          total?: number
          tracking_number?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shop_orders_delivery_area_id_fkey"
            columns: ["delivery_area_id"]
            isOneToOne: false
            referencedRelation: "shop_delivery_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_settings: {
        Row: {
          business: NonNullable<Json>
          created_at: string
          free_delivery_enabled: boolean
          free_delivery_min: number | null
          free_delivery_note: string
          free_delivery_title: string
          id: string
          payment_qrs: NonNullable<Json>
          pickup_enabled: boolean
          pickup_label: string
          policies: NonNullable<Json>
          ready_in_text: string
          shop_visible: boolean
          singleton: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          business?: NonNullable<Json>
          created_at?: string
          free_delivery_enabled?: boolean
          free_delivery_min?: number | null
          free_delivery_note?: string
          free_delivery_title?: string
          id?: string
          payment_qrs?: NonNullable<Json>
          pickup_enabled?: boolean
          pickup_label?: string
          policies?: NonNullable<Json>
          ready_in_text?: string
          shop_visible?: boolean
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          business?: NonNullable<Json>
          created_at?: string
          free_delivery_enabled?: boolean
          free_delivery_min?: number | null
          free_delivery_note?: string
          free_delivery_title?: string
          id?: string
          payment_qrs?: NonNullable<Json>
          pickup_enabled?: boolean
          pickup_label?: string
          policies?: NonNullable<Json>
          ready_in_text?: string
          shop_visible?: boolean
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      staff_permissions: {
        Row: {
          created_at: string
          granted_by: string | null
          id: string
          permission: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          id?: string
          permission: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          id?: string
          permission?: string
          user_id?: string
        }
        Relationships: []
      }
      theme_settings: {
        Row: {
          created_at: string
          draft: NonNullable<Json>
          draft_updated_at: string
          id: string
          published: NonNullable<Json>
          published_at: string | null
          singleton: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draft?: NonNullable<Json>
          draft_updated_at?: string
          id?: string
          published?: NonNullable<Json>
          published_at?: string | null
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          draft?: NonNullable<Json>
          draft_updated_at?: string
          id?: string
          published?: NonNullable<Json>
          published_at?: string | null
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      theme_versions: {
        Row: {
          created_at: string
          id: string
          label: string | null
          published_by: string | null
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label?: string | null
          published_by?: string | null
          snapshot: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          label?: string | null
          published_by?: string | null
          snapshot?: NonNullable<Json>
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
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      shop_cancel_order: {
        Args: { p_changed_by: string; p_note: string; p_order_id: string }
        Returns: undefined
      }
      shop_place_order: {
        Args: { p_items: Json; p_order: Json }
        Returns: Json
      }
    }
    Enums: {
      app_role: "owner" | "employee" | "customer"
      discount_kind: "percent" | "fixed"
      order_status:
        | "pending"
        | "processing"
        | "printed"
        | "shipped"
        | "delivered"
        | "cancelled"
      project_status:
        | "submitted"
        | "craft_review"
        | "waiting_for_customer"
        | "quote_ready"
        | "approved"
        | "in_production"
        | "quality_check"
        | "ready_for_pickup"
        | "shipped"
        | "completed"
        | "archived"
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
      app_role: ["owner", "employee", "customer"],
      discount_kind: ["percent", "fixed"],
      order_status: [
        "pending",
        "processing",
        "printed",
        "shipped",
        "delivered",
        "cancelled",
      ],
      project_status: [
        "submitted",
        "craft_review",
        "waiting_for_customer",
        "quote_ready",
        "approved",
        "in_production",
        "quality_check",
        "ready_for_pickup",
        "shipped",
        "completed",
        "archived",
      ],
    },
  },
} as const
