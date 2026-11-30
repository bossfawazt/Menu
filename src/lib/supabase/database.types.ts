
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string | null,"id": number,"metadata": NonNullable<Json>,"org_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string | null,"id"?: never,"metadata"?: NonNullable<Json>,"org_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string | null,"id"?: never,"metadata"?: NonNullable<Json>,"org_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"branch_members": {
                  Row: {
                    "branch_id": string,"created_at": string,"member_id": string,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"created_at"?: string,"member_id": string,"org_id": string
                  }
                  Update: {
                    "branch_id"?: string,"created_at"?: string,"member_id"?: string,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "branch_members_org_id_branch_id_fkey"
      columns: ["org_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "branch_members_org_id_member_id_fkey"
      columns: ["org_id","member_id"]
isOneToOne: false
      referencedRelation: "organization_members"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"branches": {
                  Row: {
                    "accepting_orders": boolean,"accepts_dine_in": boolean,"accepts_pickup": boolean,"address": string | null,"city": string | null,"created_at": string,"deleted_at": string | null,"holidays": (string)[],"id": string,"image_path": string | null,"latitude": number | null,"longitude": number | null,"name_ar": string,"name_en": string | null,"org_id": string,"phone": string | null,"sort_order": number,"status": Database["public"]['Enums']["branch_status"],"updated_at": string,"working_hours": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "accepting_orders"?: boolean,"accepts_dine_in"?: boolean,"accepts_pickup"?: boolean,"address"?: string | null,"city"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"holidays"?: (string)[],"id"?: string,"image_path"?: string | null,"latitude"?: number | null,"longitude"?: number | null,"name_ar": string,"name_en"?: string | null,"org_id": string,"phone"?: string | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["branch_status"],"updated_at"?: string,"working_hours"?: NonNullable<Json>
                  }
                  Update: {
                    "accepting_orders"?: boolean,"accepts_dine_in"?: boolean,"accepts_pickup"?: boolean,"address"?: string | null,"city"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"holidays"?: (string)[],"id"?: string,"image_path"?: string | null,"latitude"?: number | null,"longitude"?: number | null,"name_ar"?: string,"name_en"?: string | null,"org_id"?: string,"phone"?: string | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["branch_status"],"updated_at"?: string,"working_hours"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "branches_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "all_branches": boolean,"available_from": string | null,"available_to": string | null,"created_at": string,"deleted_at": string | null,"description_ar": string | null,"description_en": string | null,"id": string,"image_path": string | null,"is_visible": boolean,"menu_id": string,"name_ar": string,"name_en": string | null,"org_id": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "all_branches"?: boolean,"available_from"?: string | null,"available_to"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description_ar"?: string | null,"description_en"?: string | null,"id"?: string,"image_path"?: string | null,"is_visible"?: boolean,"menu_id": string,"name_ar": string,"name_en"?: string | null,"org_id": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "all_branches"?: boolean,"available_from"?: string | null,"available_to"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description_ar"?: string | null,"description_en"?: string | null,"id"?: string,"image_path"?: string | null,"is_visible"?: boolean,"menu_id"?: string,"name_ar"?: string,"name_en"?: string | null,"org_id"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_org_id_menu_id_fkey"
      columns: ["org_id","menu_id"]
isOneToOne: false
      referencedRelation: "menus"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"category_branches": {
                  Row: {
                    "branch_id": string,"category_id": string,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"category_id": string,"org_id": string
                  }
                  Update: {
                    "branch_id"?: string,"category_id"?: string,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "category_branches_org_id_branch_id_fkey"
      columns: ["org_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "category_branches_org_id_category_id_fkey"
      columns: ["org_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"coupons": {
                  Row: {
                    "amount_off_minor": number | null,"code": string,"created_at": string,"created_by": string | null,"id": string,"is_active": boolean,"max_redemptions": number | null,"percent_off": number | null,"plan_codes": (string)[],"redeemed_count": number,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_off_minor"?: number | null,"code": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"max_redemptions"?: number | null,"percent_off"?: number | null,"plan_codes"?: (string)[],"redeemed_count"?: number,"valid_until"?: string | null
                  }
                  Update: {
                    "amount_off_minor"?: number | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"max_redemptions"?: number | null,"percent_off"?: number | null,"plan_codes"?: (string)[],"redeemed_count"?: number,"valid_until"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"invitations": {
                  Row: {
                    "accepted_at": string | null,"all_branches": boolean,"branch_ids": (string)[],"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"org_id": string,"revoked_at": string | null,"role_key": string,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"all_branches"?: boolean,"branch_ids"?: (string)[],"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"org_id": string,"revoked_at"?: string | null,"role_key": string,"token"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"all_branches"?: boolean,"branch_ids"?: (string)[],"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"org_id"?: string,"revoked_at"?: string | null,"role_key"?: string,"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_role_key_fkey"
      columns: ["role_key"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["key"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "billing_cycle": Database["public"]['Enums']["billing_cycle"] | null,"created_at": string,"currency": string,"discount_minor": number,"due_at": string | null,"id": string,"issued_at": string,"number": string,"org_id": string,"paid_at": string | null,"period_end": string | null,"period_start": string | null,"plan_id": string | null,"status": Database["public"]['Enums']["invoice_status"],"subscription_id": string | null,"subtotal_minor": number,"tax_minor": number,"total_minor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_cycle"?: Database["public"]['Enums']["billing_cycle"] | null,"created_at"?: string,"currency"?: string,"discount_minor"?: number,"due_at"?: string | null,"id"?: string,"issued_at"?: string,"number": string,"org_id": string,"paid_at"?: string | null,"period_end"?: string | null,"period_start"?: string | null,"plan_id"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"subscription_id"?: string | null,"subtotal_minor": number,"tax_minor"?: number,"total_minor": number
                  }
                  Update: {
                    "billing_cycle"?: Database["public"]['Enums']["billing_cycle"] | null,"created_at"?: string,"currency"?: string,"discount_minor"?: number,"due_at"?: string | null,"id"?: string,"issued_at"?: string,"number"?: string,"org_id"?: string,"paid_at"?: string | null,"period_end"?: string | null,"period_start"?: string | null,"plan_id"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"subscription_id"?: string | null,"subtotal_minor"?: number,"tax_minor"?: number,"total_minor"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id"]
    }
                  ]
                },"menu_themes": {
                  Row: {
                    "background_color": string,"button_color": string,"draft": Json | null,"font": string,"org_id": string,"primary_color": string,"product_layout": string,"published_at": string | null,"show_calories": boolean,"show_cover": boolean,"show_featured": boolean,"show_logo": boolean,"show_search": boolean,"template": Database["public"]['Enums']["menu_template"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "background_color"?: string,"button_color"?: string,"draft"?: Json | null,"font"?: string,"org_id": string,"primary_color"?: string,"product_layout"?: string,"published_at"?: string | null,"show_calories"?: boolean,"show_cover"?: boolean,"show_featured"?: boolean,"show_logo"?: boolean,"show_search"?: boolean,"template"?: Database["public"]['Enums']["menu_template"],"updated_at"?: string
                  }
                  Update: {
                    "background_color"?: string,"button_color"?: string,"draft"?: Json | null,"font"?: string,"org_id"?: string,"primary_color"?: string,"product_layout"?: string,"published_at"?: string | null,"show_calories"?: boolean,"show_cover"?: boolean,"show_featured"?: boolean,"show_logo"?: boolean,"show_search"?: boolean,"template"?: Database["public"]['Enums']["menu_template"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "menu_themes_org_id_fkey"
      columns: ["org_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"menus": {
                  Row: {
                    "created_at": string,"id": string,"is_default": boolean,"name": string,"org_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_default"?: boolean,"name"?: string,"org_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_default"?: boolean,"name"?: string,"org_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "menus_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"modifier_groups": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"max_select": number,"min_select": number,"name_ar": string,"name_en": string | null,"org_id": string,"selection_type": Database["public"]['Enums']["selection_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"max_select"?: number,"min_select"?: number,"name_ar": string,"name_en"?: string | null,"org_id": string,"selection_type"?: Database["public"]['Enums']["selection_type"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"max_select"?: number,"min_select"?: number,"name_ar"?: string,"name_en"?: string | null,"org_id"?: string,"selection_type"?: Database["public"]['Enums']["selection_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "modifier_groups_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"modifier_options": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"group_id": string,"id": string,"is_available": boolean,"is_default": boolean,"name_ar": string,"name_en": string | null,"org_id": string,"price_minor": number,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"group_id": string,"id"?: string,"is_available"?: boolean,"is_default"?: boolean,"name_ar": string,"name_en"?: string | null,"org_id": string,"price_minor"?: number,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"group_id"?: string,"id"?: string,"is_available"?: boolean,"is_default"?: boolean,"name_ar"?: string,"name_en"?: string | null,"org_id"?: string,"price_minor"?: number,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "modifier_options_org_id_group_id_fkey"
      columns: ["org_id","group_id"]
isOneToOne: false
      referencedRelation: "modifier_groups"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"notification_deliveries": {
                  Row: {
                    "channel": string,"created_at": string,"error": string | null,"id": string,"notification_id": string,"provider": string | null,"sent_at": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "channel": string,"created_at"?: string,"error"?: string | null,"id"?: string,"notification_id": string,"provider"?: string | null,"sent_at"?: string | null,"status"?: string
                  }
                  Update: {
                    "channel"?: string,"created_at"?: string,"error"?: string | null,"id"?: string,"notification_id"?: string,"provider"?: string | null,"sent_at"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_deliveries_notification_id_fkey"
      columns: ["notification_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"data": NonNullable<Json>,"id": string,"link": string | null,"org_id": string | null,"read_at": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"link"?: string | null,"org_id"?: string | null,"read_at"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"link"?: string | null,"org_id"?: string | null,"read_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"order_item_modifiers": {
                  Row: {
                    "group_name_ar": string,"group_name_en": string | null,"id": string,"option_id": string | null,"option_name_ar": string,"option_name_en": string | null,"order_item_id": string,"org_id": string,"price_minor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "group_name_ar": string,"group_name_en"?: string | null,"id"?: string,"option_id"?: string | null,"option_name_ar": string,"option_name_en"?: string | null,"order_item_id": string,"org_id": string,"price_minor"?: number
                  }
                  Update: {
                    "group_name_ar"?: string,"group_name_en"?: string | null,"id"?: string,"option_id"?: string | null,"option_name_ar"?: string,"option_name_en"?: string | null,"order_item_id"?: string,"org_id"?: string,"price_minor"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_item_modifiers_org_id_option_id_fkey"
      columns: ["org_id","option_id"]
isOneToOne: false
      referencedRelation: "modifier_options"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "order_item_modifiers_org_id_order_item_id_fkey"
      columns: ["org_id","order_item_id"]
isOneToOne: false
      referencedRelation: "order_items"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "category_id": string | null,"created_at": string,"id": string,"line_total_minor": number,"modifiers_total_minor": number,"name_ar": string,"name_en": string | null,"notes": string | null,"order_id": string,"org_id": string,"product_id": string | null,"quantity": number,"unit_price_minor": number,"unit_sale_price_minor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: string | null,"created_at"?: string,"id"?: string,"line_total_minor": number,"modifiers_total_minor"?: number,"name_ar": string,"name_en"?: string | null,"notes"?: string | null,"order_id": string,"org_id": string,"product_id"?: string | null,"quantity": number,"unit_price_minor": number,"unit_sale_price_minor": number
                  }
                  Update: {
                    "category_id"?: string | null,"created_at"?: string,"id"?: string,"line_total_minor"?: number,"modifiers_total_minor"?: number,"name_ar"?: string,"name_en"?: string | null,"notes"?: string | null,"order_id"?: string,"org_id"?: string,"product_id"?: string | null,"quantity"?: number,"unit_price_minor"?: number,"unit_sale_price_minor"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_org_id_order_id_fkey"
      columns: ["org_id","order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "order_items_org_id_product_id_fkey"
      columns: ["org_id","product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"order_status_history": {
                  Row: {
                    "changed_by": string | null,"created_at": string,"from_status": Database["public"]['Enums']["order_status"] | null,"id": string,"note": string | null,"order_id": string,"org_id": string,"to_status": Database["public"]['Enums']["order_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_by"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["order_status"] | null,"id"?: string,"note"?: string | null,"order_id": string,"org_id": string,"to_status": Database["public"]['Enums']["order_status"]
                  }
                  Update: {
                    "changed_by"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["order_status"] | null,"id"?: string,"note"?: string | null,"order_id"?: string,"org_id"?: string,"to_status"?: Database["public"]['Enums']["order_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_status_history_org_id_order_id_fkey"
      columns: ["org_id","order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "accepted_at": string | null,"branch_id": string,"branch_name": string | null,"cancelled_at": string | null,"completed_at": string | null,"created_at": string,"currency": string,"customer_name": string | null,"customer_phone": string | null,"device_id": string | null,"discount_minor": number,"id": string,"idempotency_key": string,"locale": string,"notes": string | null,"order_number": number,"order_type": Database["public"]['Enums']["order_type"],"org_id": string,"paid_at": string | null,"payment_method": Database["public"]['Enums']["order_payment_method"],"payment_status": Database["public"]['Enums']["order_payment_status"],"preparing_at": string | null,"prices_include_tax": boolean,"public_token": string,"ready_at": string | null,"rejected_at": string | null,"request_hash": string,"status": Database["public"]['Enums']["order_status"],"subtotal_minor": number,"table_id": string | null,"table_label": string | null,"tax_minor": number,"tax_rate_bps": number,"total_minor": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"branch_id": string,"branch_name"?: string | null,"cancelled_at"?: string | null,"completed_at"?: string | null,"created_at"?: string,"currency"?: string,"customer_name"?: string | null,"customer_phone"?: string | null,"device_id"?: string | null,"discount_minor"?: number,"id"?: string,"idempotency_key": string,"locale"?: string,"notes"?: string | null,"order_number": number,"order_type": Database["public"]['Enums']["order_type"],"org_id": string,"paid_at"?: string | null,"payment_method"?: Database["public"]['Enums']["order_payment_method"],"payment_status"?: Database["public"]['Enums']["order_payment_status"],"preparing_at"?: string | null,"prices_include_tax"?: boolean,"public_token"?: string,"ready_at"?: string | null,"rejected_at"?: string | null,"request_hash": string,"status"?: Database["public"]['Enums']["order_status"],"subtotal_minor": number,"table_id"?: string | null,"table_label"?: string | null,"tax_minor"?: number,"tax_rate_bps"?: number,"total_minor": number,"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"branch_id"?: string,"branch_name"?: string | null,"cancelled_at"?: string | null,"completed_at"?: string | null,"created_at"?: string,"currency"?: string,"customer_name"?: string | null,"customer_phone"?: string | null,"device_id"?: string | null,"discount_minor"?: number,"id"?: string,"idempotency_key"?: string,"locale"?: string,"notes"?: string | null,"order_number"?: number,"order_type"?: Database["public"]['Enums']["order_type"],"org_id"?: string,"paid_at"?: string | null,"payment_method"?: Database["public"]['Enums']["order_payment_method"],"payment_status"?: Database["public"]['Enums']["order_payment_status"],"preparing_at"?: string | null,"prices_include_tax"?: boolean,"public_token"?: string,"ready_at"?: string | null,"rejected_at"?: string | null,"request_hash"?: string,"status"?: Database["public"]['Enums']["order_status"],"subtotal_minor"?: number,"table_id"?: string | null,"table_label"?: string | null,"tax_minor"?: number,"tax_rate_bps"?: number,"total_minor"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_org_id_branch_id_fkey"
      columns: ["org_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "orders_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_org_id_table_id_fkey"
      columns: ["org_id","table_id"]
isOneToOne: false
      referencedRelation: "restaurant_tables"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"org_counters": {
                  Row: {
                    "next_order_number": number,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "next_order_number"?: number,"org_id": string
                  }
                  Update: {
                    "next_order_number"?: number,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_counters_org_id_fkey"
      columns: ["org_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_members": {
                  Row: {
                    "all_branches": boolean,"created_at": string,"id": string,"invited_by": string | null,"org_id": string,"role_key": string,"status": Database["public"]['Enums']["member_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "all_branches"?: boolean,"created_at"?: string,"id"?: string,"invited_by"?: string | null,"org_id": string,"role_key": string,"status"?: Database["public"]['Enums']["member_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "all_branches"?: boolean,"created_at"?: string,"id"?: string,"invited_by"?: string | null,"org_id"?: string,"role_key"?: string,"status"?: Database["public"]['Enums']["member_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_members_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "organization_members_profile_fk"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "organization_members_role_key_fkey"
      columns: ["role_key"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["key"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "business_type": Database["public"]['Enums']["business_type"],"city": string | null,"country_code": string,"cover_path": string | null,"created_at": string,"created_by": string | null,"currency": string,"deleted_at": string | null,"id": string,"logo_path": string | null,"name": string,"onboarding_completed_at": string | null,"phone": string | null,"slug": string,"status": Database["public"]['Enums']["org_status"],"suspension_reason": string | null,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_type"?: Database["public"]['Enums']["business_type"],"city"?: string | null,"country_code"?: string,"cover_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"deleted_at"?: string | null,"id"?: string,"logo_path"?: string | null,"name": string,"onboarding_completed_at"?: string | null,"phone"?: string | null,"slug": string,"status"?: Database["public"]['Enums']["org_status"],"suspension_reason"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "business_type"?: Database["public"]['Enums']["business_type"],"city"?: string | null,"country_code"?: string,"cover_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"deleted_at"?: string | null,"id"?: string,"logo_path"?: string | null,"name"?: string,"onboarding_completed_at"?: string | null,"phone"?: string | null,"slug"?: string,"status"?: Database["public"]['Enums']["org_status"],"suspension_reason"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payments": {
                  Row: {
                    "amount_minor": number,"created_at": string,"currency": string,"id": string,"invoice_id": string | null,"method": string | null,"notes": string | null,"org_id": string,"paid_at": string | null,"provider": string,"provider_reference": string | null,"recorded_by": string | null,"status": Database["public"]['Enums']["payment_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_minor": number,"created_at"?: string,"currency"?: string,"id"?: string,"invoice_id"?: string | null,"method"?: string | null,"notes"?: string | null,"org_id": string,"paid_at"?: string | null,"provider"?: string,"provider_reference"?: string | null,"recorded_by"?: string | null,"status"?: Database["public"]['Enums']["payment_status"]
                  }
                  Update: {
                    "amount_minor"?: number,"created_at"?: string,"currency"?: string,"id"?: string,"invoice_id"?: string | null,"method"?: string | null,"notes"?: string | null,"org_id"?: string,"paid_at"?: string | null,"provider"?: string,"provider_reference"?: string | null,"recorded_by"?: string | null,"status"?: Database["public"]['Enums']["payment_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"permissions": {
                  Row: {
                    "description": string,"key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"key": string
                  }
                  Update: {
                    "description"?: string,"key"?: string
                  }
                  Relationships: [
                    
                  ]
                },"plan_features": {
                  Row: {
                    "enabled": boolean,"feature_key": string,"plan_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "enabled"?: boolean,"feature_key": string,"plan_id": string
                  }
                  Update: {
                    "enabled"?: boolean,"feature_key"?: string,"plan_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_features_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "code": string,"created_at": string,"currency": string,"description_ar": string | null,"description_en": string | null,"id": string,"is_active": boolean,"is_default_free": boolean,"is_public": boolean,"max_branches": number | null,"max_products": number | null,"max_staff": number | null,"name_ar": string,"name_en": string,"price_monthly_minor": number,"price_yearly_minor": number,"sort_order": number,"trial_days": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"currency"?: string,"description_ar"?: string | null,"description_en"?: string | null,"id"?: string,"is_active"?: boolean,"is_default_free"?: boolean,"is_public"?: boolean,"max_branches"?: number | null,"max_products"?: number | null,"max_staff"?: number | null,"name_ar": string,"name_en": string,"price_monthly_minor"?: number,"price_yearly_minor"?: number,"sort_order"?: number,"trial_days"?: number,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"currency"?: string,"description_ar"?: string | null,"description_en"?: string | null,"id"?: string,"is_active"?: boolean,"is_default_free"?: boolean,"is_public"?: boolean,"max_branches"?: number | null,"max_products"?: number | null,"max_staff"?: number | null,"name_ar"?: string,"name_en"?: string,"price_monthly_minor"?: number,"price_yearly_minor"?: number,"sort_order"?: number,"trial_days"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"platform_settings": {
                  Row: {
                    "is_public": boolean,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "is_public"?: boolean,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "is_public"?: boolean,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"platform_staff": {
                  Row: {
                    "created_at": string,"is_active": boolean,"role": Database["public"]['Enums']["platform_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"is_active"?: boolean,"role": Database["public"]['Enums']["platform_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"is_active"?: boolean,"role"?: Database["public"]['Enums']["platform_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_branches": {
                  Row: {
                    "branch_id": string,"is_available": boolean,"org_id": string,"product_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"is_available"?: boolean,"org_id": string,"product_id": string
                  }
                  Update: {
                    "branch_id"?: string,"is_available"?: boolean,"org_id"?: string,"product_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_branches_org_id_branch_id_fkey"
      columns: ["org_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "product_branches_org_id_product_id_fkey"
      columns: ["org_id","product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"product_images": {
                  Row: {
                    "created_at": string,"id": string,"org_id": string,"path": string,"product_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"org_id": string,"path": string,"product_id": string,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"org_id"?: string,"path"?: string,"product_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_images_org_id_product_id_fkey"
      columns: ["org_id","product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"product_modifier_groups": {
                  Row: {
                    "group_id": string,"org_id": string,"product_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"org_id": string,"product_id": string,"sort_order"?: number
                  }
                  Update: {
                    "group_id"?: string,"org_id"?: string,"product_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_modifier_groups_org_id_group_id_fkey"
      columns: ["org_id","group_id"]
isOneToOne: false
      referencedRelation: "modifier_groups"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "product_modifier_groups_org_id_product_id_fkey"
      columns: ["org_id","product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"products": {
                  Row: {
                    "all_branches": boolean,"allergens": (string)[],"calories": number | null,"category_id": string,"created_at": string,"deleted_at": string | null,"description_ar": string | null,"description_en": string | null,"id": string,"image_path": string | null,"is_available": boolean,"is_featured": boolean,"is_visible": boolean,"name_ar": string,"name_en": string | null,"org_id": string,"prep_minutes": number | null,"price_minor": number,"sale_price_minor": number | null,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "all_branches"?: boolean,"allergens"?: (string)[],"calories"?: number | null,"category_id": string,"created_at"?: string,"deleted_at"?: string | null,"description_ar"?: string | null,"description_en"?: string | null,"id"?: string,"image_path"?: string | null,"is_available"?: boolean,"is_featured"?: boolean,"is_visible"?: boolean,"name_ar": string,"name_en"?: string | null,"org_id": string,"prep_minutes"?: number | null,"price_minor": number,"sale_price_minor"?: number | null,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "all_branches"?: boolean,"allergens"?: (string)[],"calories"?: number | null,"category_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"description_ar"?: string | null,"description_en"?: string | null,"id"?: string,"image_path"?: string | null,"is_available"?: boolean,"is_featured"?: boolean,"is_visible"?: boolean,"name_ar"?: string,"name_en"?: string | null,"org_id"?: string,"prep_minutes"?: number | null,"price_minor"?: number,"sale_price_minor"?: number | null,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_org_id_category_id_fkey"
      columns: ["org_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"full_name": string | null,"id": string,"locale": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id": string,"locale"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id"?: string,"locale"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"qr_codes": {
                  Row: {
                    "branch_id": string | null,"created_at": string,"id": string,"is_active": boolean,"kind": Database["public"]['Enums']["qr_kind"],"label": string | null,"org_id": string,"scan_count": number,"table_id": string | null,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id"?: string | null,"created_at"?: string,"id"?: string,"is_active"?: boolean,"kind": Database["public"]['Enums']["qr_kind"],"label"?: string | null,"org_id": string,"scan_count"?: number,"table_id"?: string | null,"token"?: string
                  }
                  Update: {
                    "branch_id"?: string | null,"created_at"?: string,"id"?: string,"is_active"?: boolean,"kind"?: Database["public"]['Enums']["qr_kind"],"label"?: string | null,"org_id"?: string,"scan_count"?: number,"table_id"?: string | null,"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "qr_codes_org_id_branch_id_fkey"
      columns: ["org_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "qr_codes_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qr_codes_org_id_table_id_fkey"
      columns: ["org_id","table_id"]
isOneToOne: false
      referencedRelation: "restaurant_tables"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "bucket": string,"hits": number,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket": string,"hits"?: number,"window_start": string
                  }
                  Update: {
                    "bucket"?: string,"hits"?: number,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"restaurant_settings": {
                  Row: {
                    "allow_order_notes": boolean,"default_locale": string,"org_id": string,"prices_include_tax": boolean,"require_customer_name": boolean,"require_customer_phone": boolean,"tax_number": string | null,"tax_rate_bps": number,"updated_at": string,"welcome_message_ar": string | null,"welcome_message_en": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_order_notes"?: boolean,"default_locale"?: string,"org_id": string,"prices_include_tax"?: boolean,"require_customer_name"?: boolean,"require_customer_phone"?: boolean,"tax_number"?: string | null,"tax_rate_bps"?: number,"updated_at"?: string,"welcome_message_ar"?: string | null,"welcome_message_en"?: string | null
                  }
                  Update: {
                    "allow_order_notes"?: boolean,"default_locale"?: string,"org_id"?: string,"prices_include_tax"?: boolean,"require_customer_name"?: boolean,"require_customer_phone"?: boolean,"tax_number"?: string | null,"tax_rate_bps"?: number,"updated_at"?: string,"welcome_message_ar"?: string | null,"welcome_message_en"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "restaurant_settings_org_id_fkey"
      columns: ["org_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"restaurant_tables": {
                  Row: {
                    "branch_id": string,"created_at": string,"deleted_at": string | null,"id": string,"is_active": boolean,"label": string,"number": number | null,"org_id": string,"seats": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_active"?: boolean,"label": string,"number"?: number | null,"org_id": string,"seats"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_active"?: boolean,"label"?: string,"number"?: number | null,"org_id"?: string,"seats"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "restaurant_tables_org_id_branch_id_fkey"
      columns: ["org_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"role_permissions": {
                  Row: {
                    "permission_key": string,"role_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "permission_key": string,"role_key": string
                  }
                  Update: {
                    "permission_key"?: string,"role_key"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_permissions_permission_key_fkey"
      columns: ["permission_key"]
isOneToOne: false
      referencedRelation: "permissions"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "role_permissions_role_key_fkey"
      columns: ["role_key"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["key"]
    }
                  ]
                },"roles": {
                  Row: {
                    "branch_scoped": boolean,"key": string,"name_ar": string,"name_en": string,"rank": number,"scope": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_scoped"?: boolean,"key": string,"name_ar": string,"name_en": string,"rank": number,"scope": string
                  }
                  Update: {
                    "branch_scoped"?: boolean,"key"?: string,"name_ar"?: string,"name_en"?: string,"rank"?: number,"scope"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscription_events": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"data": NonNullable<Json>,"event_type": string,"id": string,"org_id": string,"subscription_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"event_type": string,"id"?: string,"org_id": string,"subscription_id"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"event_type"?: string,"id"?: string,"org_id"?: string,"subscription_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscription_events_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_events_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "billing_cycle": Database["public"]['Enums']["billing_cycle"],"cancel_at_period_end": boolean,"canceled_at": string | null,"coupon_id": string | null,"created_at": string,"current_period_end": string | null,"current_period_start": string,"discount_percent": number,"grace_days": number,"id": string,"org_id": string,"pending_billing_cycle": Database["public"]['Enums']["billing_cycle"] | null,"pending_plan_id": string | null,"plan_id": string,"status": Database["public"]['Enums']["subscription_status"],"trial_ends_at": string | null,"trial_used": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_cycle"?: Database["public"]['Enums']["billing_cycle"],"cancel_at_period_end"?: boolean,"canceled_at"?: string | null,"coupon_id"?: string | null,"created_at"?: string,"current_period_end"?: string | null,"current_period_start"?: string,"discount_percent"?: number,"grace_days"?: number,"id"?: string,"org_id": string,"pending_billing_cycle"?: Database["public"]['Enums']["billing_cycle"] | null,"pending_plan_id"?: string | null,"plan_id": string,"status": Database["public"]['Enums']["subscription_status"],"trial_ends_at"?: string | null,"trial_used"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "billing_cycle"?: Database["public"]['Enums']["billing_cycle"],"cancel_at_period_end"?: boolean,"canceled_at"?: string | null,"coupon_id"?: string | null,"created_at"?: string,"current_period_end"?: string | null,"current_period_start"?: string,"discount_percent"?: number,"grace_days"?: number,"id"?: string,"org_id"?: string,"pending_billing_cycle"?: Database["public"]['Enums']["billing_cycle"] | null,"pending_plan_id"?: string | null,"plan_id"?: string,"status"?: Database["public"]['Enums']["subscription_status"],"trial_ends_at"?: string | null,"trial_used"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_coupon_id_fkey"
      columns: ["coupon_id"]
isOneToOne: false
      referencedRelation: "coupons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_org_id_fkey"
      columns: ["org_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_pending_plan_id_fkey"
      columns: ["pending_plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    }
                  ]
                },"support_access_grants": {
                  Row: {
                    "created_at": string,"expires_at": string,"granted_by": string | null,"id": string,"org_id": string,"reason": string,"revoked_at": string | null,"staff_user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at": string,"granted_by"?: string | null,"id"?: string,"org_id": string,"reason": string,"revoked_at"?: string | null,"staff_user_id": string
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string,"granted_by"?: string | null,"id"?: string,"org_id"?: string,"reason"?: string,"revoked_at"?: string | null,"staff_user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_access_grants_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"support_messages": {
                  Row: {
                    "attachment_path": string | null,"author_id": string | null,"body": string,"created_at": string,"id": string,"is_staff": boolean,"org_id": string,"ticket_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_path"?: string | null,"author_id"?: string | null,"body": string,"created_at"?: string,"id"?: string,"is_staff"?: boolean,"org_id": string,"ticket_id": string
                  }
                  Update: {
                    "attachment_path"?: string | null,"author_id"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"is_staff"?: boolean,"org_id"?: string,"ticket_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_messages_author_profile_fk"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_messages_org_id_ticket_id_fkey"
      columns: ["org_id","ticket_id"]
isOneToOne: false
      referencedRelation: "support_tickets"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"support_tickets": {
                  Row: {
                    "category": string,"closed_at": string | null,"created_at": string,"created_by": string | null,"id": string,"last_message_at": string,"number": number,"org_id": string,"priority": Database["public"]['Enums']["ticket_priority"],"status": Database["public"]['Enums']["ticket_status"],"subject": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"closed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"last_message_at"?: string,"number"?: never,"org_id": string,"priority"?: Database["public"]['Enums']["ticket_priority"],"status"?: Database["public"]['Enums']["ticket_status"],"subject": string,"updated_at"?: string
                  }
                  Update: {
                    "category"?: string,"closed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"last_message_at"?: string,"number"?: never,"org_id"?: string,"priority"?: Database["public"]['Enums']["ticket_priority"],"status"?: Database["public"]['Enums']["ticket_status"],"subject"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_tickets_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_token": string }; Returns: string
                           },
"add_support_message":
{ Args: { "p_attachment"?: string,"p_body": string,"p_ticket": string }; Returns: string
                           },
"admin_change_plan":
{ Args: { "p_cycle": string,"p_days": number,"p_org": string,"p_plan_code": string,"p_reason": string }; Returns: undefined
                           },
"admin_extend_subscription":
{ Args: { "p_days": number,"p_org": string,"p_reason": string }; Returns: undefined
                           },
"admin_get_organization":
{ Args: { "p_org": string }; Returns: Json
                           },
"admin_grant_trial":
{ Args: { "p_days": number,"p_org": string,"p_plan_code": string,"p_reason": string }; Returns: undefined
                           },
"admin_issue_invoice":
{ Args: { "p_cycle": string,"p_org": string,"p_plan_code": string }; Returns: string
                           },
"admin_list_organizations":
{ Args: { "p_page"?: number,"p_page_size"?: number,"p_plan"?: string,"p_search"?: string,"p_status"?: string }; Returns: Json
                           },
"admin_list_users":
{ Args: { "p_page"?: number,"p_search"?: string }; Returns: Json
                           },
"admin_platform_metrics":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_record_payment":
{ Args: { "p_invoice": string,"p_method": string,"p_notes": string,"p_reference": string }; Returns: string
                           },
"admin_request_support_access":
{ Args: { "p_hours": number,"p_org": string,"p_reason": string }; Returns: string
                           },
"admin_revoke_support_access":
{ Args: { "p_grant": string }; Returns: undefined
                           },
"admin_run_lifecycle":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"admin_set_discount":
{ Args: { "p_org": string,"p_percent": number,"p_reason": string }; Returns: undefined
                           },
"admin_set_org_status":
{ Args: { "p_org": string,"p_reason": string,"p_status": string }; Returns: undefined
                           },
"admin_update_ticket":
{ Args: { "p_priority": string,"p_status": string,"p_ticket": string }; Returns: undefined
                           },
"admin_void_invoice":
{ Args: { "p_invoice": string }; Returns: undefined
                           },
"close_support_ticket":
{ Args: { "p_ticket": string }; Returns: undefined
                           },
"create_organization":
{ Args: { "p": Json }; Returns: Json
                           },
"create_support_ticket":
{ Args: { "p_attachment"?: string,"p_body": string,"p_category": string,"p_org": string,"p_subject": string }; Returns: string
                           },
"get_invitation":
{ Args: { "p_token": string }; Returns: Json
                           },
"get_order_tracking":
{ Args: { "p_token": string }; Returns: Json
                           },
"get_org_entitlements":
{ Args: { "p_org": string }; Returns: Json
                           },
"get_public_contact":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_public_menu":
{ Args: { "p_branch"?: string,"p_slug": string }; Returns: Json
                           },
"get_public_plans":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_table_by_token":
{ Args: { "p_slug": string,"p_token": string }; Returns: Json
                           },
"invite_member":
{ Args: { "p_all_branches": boolean,"p_branch_ids": (string)[],"p_email": string,"p_org": string,"p_role": string }; Returns: Json
                           },
"mark_all_notifications_read":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"org_advanced_report":
{ Args: { "p_branch": string,"p_from": string,"p_org": string,"p_to": string }; Returns: Json
                           },
"org_dashboard":
{ Args: { "p_branch": string,"p_from": string,"p_org": string,"p_to": string }; Returns: Json
                           },
"org_sales_series":
{ Args: { "p_branch": string,"p_bucket": string,"p_from": string,"p_org": string,"p_to": string }; Returns: Json
                           },
"place_order":
{ Args: { "p": Json,"p_slug": string }; Returns: Json
                           },
"remove_member":
{ Args: { "p_member": string }; Returns: undefined
                           },
"reorder_items":
{ Args: { "p_ids": (string)[],"p_org": string,"p_table": string }; Returns: undefined
                           },
"request_plan_change":
{ Args: { "p_coupon"?: string,"p_cycle": string,"p_org": string,"p_plan_code": string,"p_start_trial"?: boolean }; Returns: Json
                           },
"resolve_qr":
{ Args: { "p_token": string }; Returns: Json
                           },
"revoke_invitation":
{ Args: { "p_invitation": string }; Returns: undefined
                           },
"set_cancel_at_period_end":
{ Args: { "p_cancel": boolean,"p_org": string }; Returns: undefined
                           },
"slug_available":
{ Args: { "p_slug": string }; Returns: boolean
                           },
"update_member":
{ Args: { "p_all_branches": boolean,"p_branch_ids": (string)[],"p_member": string,"p_role": string,"p_status": string }; Returns: undefined
                           },
"update_order_payment":
{ Args: { "p_method": string,"p_order": string,"p_status": string }; Returns: undefined
                           },
"update_order_status":
{ Args: { "p_note"?: string,"p_order": string,"p_status": string }; Returns: undefined
                           }
          }
          Enums: {
            "billing_cycle": "monthly"|"yearly","branch_status": "active"|"inactive","business_type": "restaurant"|"cafe"|"bakery"|"sweets"|"juices"|"food_truck"|"other","invoice_status": "draft"|"issued"|"paid"|"void","member_status": "active"|"disabled","menu_template": "modern"|"minimal"|"classic","order_payment_method": "cash"|"card"|"online"|"other","order_payment_status": "unpaid"|"paid"|"refunded","order_status": "new"|"accepted"|"preparing"|"ready"|"completed"|"rejected"|"cancelled","order_type": "dine_in"|"pickup","org_status": "active"|"suspended","payment_status": "pending"|"paid"|"failed"|"refunded"|"canceled","platform_role": "platform_owner"|"platform_support","qr_kind": "menu"|"branch"|"table","selection_type": "single"|"multiple","subscription_status": "trialing"|"active"|"past_due"|"canceled"|"expired","ticket_priority": "low"|"normal"|"high"|"urgent","ticket_status": "open"|"pending"|"answered"|"closed"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "billing_cycle": ["monthly", "yearly"],"branch_status": ["active", "inactive"],"business_type": ["restaurant", "cafe", "bakery", "sweets", "juices", "food_truck", "other"],"invoice_status": ["draft", "issued", "paid", "void"],"member_status": ["active", "disabled"],"menu_template": ["modern", "minimal", "classic"],"order_payment_method": ["cash", "card", "online", "other"],"order_payment_status": ["unpaid", "paid", "refunded"],"order_status": ["new", "accepted", "preparing", "ready", "completed", "rejected", "cancelled"],"order_type": ["dine_in", "pickup"],"org_status": ["active", "suspended"],"payment_status": ["pending", "paid", "failed", "refunded", "canceled"],"platform_role": ["platform_owner", "platform_support"],"qr_kind": ["menu", "branch", "table"],"selection_type": ["single", "multiple"],"subscription_status": ["trialing", "active", "past_due", "canceled", "expired"],"ticket_priority": ["low", "normal", "high", "urgent"],"ticket_status": ["open", "pending", "answered", "closed"]
          }
        }
} as const
