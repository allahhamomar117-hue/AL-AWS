import { getActiveQueryClient } from '../shared/queryClient';

export const DEMO_COMPANY_ID = '00000000-0000-4000-8000-000000000001';

type DemoRow = Record<string, unknown>;
type DemoTables = Record<string, DemoRow[]>;

const daysAgo = (days: number): string => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
};

const timestampDaysAgo = (days: number, time: string): string =>
  `${daysAgo(days)}T${time}:00.000Z`;

const baseline: DemoTables = {
  companies: [
    {
      id: DEMO_COMPANY_ID,
      name: 'Sample Plastics Factory',
      slug: 'demo-factory',
      logo_url: null,
      is_active: true,
      is_demo: true,
      created_at: '2026-01-01T08:00:00.000Z',
    },
  ],
  app_settings: [
    {
      id: 1,
      company_id: DEMO_COMPANY_ID,
      logo_url: null,
      currency_symbol: '$',
      qr_code_data: null,
      qr_code_enabled: false,
    },
  ],
  invoice_settings: [
    {
      id: 1,
      company_id: DEMO_COMPANY_ID,
      address: 'Industrial Zone, Aleppo',
      phone: '+963 21 555 0142',
    },
  ],
  customers: [
    {
      id: 'demo-customer-001',
      company_id: DEMO_COMPANY_ID,
      name: 'Blue Gate Trading',
      initials: 'BG',
      location: 'Aleppo',
      balance: 1840,
      phone: '+963 944 123 456',
      notes: 'Packaging and household goods',
      last_payment: '2026-12-12',
      created_at: '2026-01-10T10:00:00.000Z',
    },
    {
      id: 'demo-customer-002',
      company_id: DEMO_COMPANY_ID,
      name: 'Cedar Market',
      initials: 'CM',
      location: 'Damascus',
      balance: 620,
      phone: '+963 944 234 567',
      notes: 'Monthly orders',
      last_payment: '2026-12-05',
      created_at: '2026-02-04T10:00:00.000Z',
    },
    {
      id: 'demo-customer-003',
      company_id: DEMO_COMPANY_ID,
      name: 'Stone Bridge Supplies',
      initials: 'SB',
      location: 'Homs',
      balance: 580,
      phone: '+963 944 567 890',
      notes: 'Wholesale household goods',
      last_payment: daysAgo(4),
      created_at: '2026-03-12T10:00:00.000Z',
    },
  ],
  products: [
    {
      id: 'demo-product-001',
      company_id: DEMO_COMPANY_ID,
      name: 'Food Storage Container',
      stock: 840,
      image: '/product-images/food-container.svg',
      max_stock: 1200,
      created_at: '2026-01-11T10:00:00.000Z',
    },
    {
      id: 'demo-product-002',
      company_id: DEMO_COMPANY_ID,
      name: 'Kitchen Organizer',
      stock: 460,
      image: '/product-images/kitchen-organizer.svg',
      max_stock: 800,
      created_at: '2026-01-14T10:00:00.000Z',
    },
    {
      id: 'demo-product-003',
      company_id: DEMO_COMPANY_ID,
      name: 'Laundry Basket',
      stock: 215,
      image: '/product-images/laundry-basket.svg',
      max_stock: 600,
      created_at: '2026-02-01T10:00:00.000Z',
    },
    {
      id: 'demo-product-004',
      company_id: DEMO_COMPANY_ID,
      name: 'Custom Storage Lid',
      stock: 360,
      image: '/product-images/food-container.svg',
      max_stock: 800,
      created_at: '2026-03-18T10:00:00.000Z',
    },
  ],
  materials: [
    {
      id: 'demo-material-001',
      company_id: DEMO_COMPANY_ID,
      name: 'Polypropylene (PP)',
      amount: 2750,
      unit: 'kg',
      max_stock: 5000,
    },
    {
      id: 'demo-material-002',
      company_id: DEMO_COMPANY_ID,
      name: 'High-density polyethylene (HDPE)',
      amount: 1380,
      unit: 'kg',
      max_stock: 3000,
    },
  ],
  dyes: [
    {
      id: 'demo-dye-001',
      company_id: DEMO_COMPANY_ID,
      name: 'Ocean Blue',
      amount: 86,
      unit: 'kg',
      color: '#2563eb',
      max_stock: 200,
    },
    {
      id: 'demo-dye-002',
      company_id: DEMO_COMPANY_ID,
      name: 'Warm White',
      amount: 124,
      unit: 'kg',
      color: '#e5e7eb',
      max_stock: 250,
    },
  ],
  invoices: [
    {
      id: 'demo-invoice-001',
      company_id: DEMO_COMPANY_ID,
      invoice_number: 2401,
      invoice_type: 'customer',
      client_name: 'Blue Gate Trading',
      customer_id: 'demo-customer-001',
      amount: 3260,
      date: '2026-12-12',
      created_at: '2026-12-12T09:30:00.000Z',
      status: 'unpaid',
    },
    {
      id: 'demo-invoice-002',
      company_id: DEMO_COMPANY_ID,
      invoice_number: 2402,
      invoice_type: 'products',
      client_name: 'Cedar Market',
      customer_id: 'demo-customer-002',
      amount: 1780,
      date: '2026-12-15',
      created_at: '2026-12-15T11:15:00.000Z',
      status: 'unpaid',
    },
    {
      id: 'demo-invoice-003',
      company_id: DEMO_COMPANY_ID,
      invoice_number: 2403,
      invoice_type: 'products',
      client_name: 'Blue Gate Trading',
      customer_id: 'demo-customer-001',
      amount: 640,
      date: daysAgo(5),
      created_at: timestampDaysAgo(5, '10:20'),
      status: 'paid',
    },
    {
      id: 'demo-invoice-004',
      company_id: DEMO_COMPANY_ID,
      invoice_number: 2404,
      invoice_type: 'customer',
      client_name: 'Stone Bridge Supplies',
      customer_id: 'demo-customer-003',
      amount: 980,
      date: daysAgo(3),
      created_at: timestampDaysAgo(3, '14:10'),
      status: 'unpaid',
    },
  ],
  invoice_items: [
    {
      id: 'demo-invoice-item-001',
      company_id: DEMO_COMPANY_ID,
      invoice_id: 'demo-invoice-001',
      product_id: null,
      item_title: 'Custom molding and production setup',
      item_subtitle: 'Production service for Blue Gate Trading',
      item_quantity: 1,
      item_price: 3260,
      item_total: 3260,
      product_name: 'Custom molding and production setup',
      quantity: 1,
      price: 3260,
      amount: 3260,
    },
    {
      id: 'demo-invoice-item-002',
      company_id: DEMO_COMPANY_ID,
      invoice_id: 'demo-invoice-002',
      product_id: 'demo-product-002',
      item_title: 'Kitchen Organizer',
      item_subtitle: 'Finished product',
      item_quantity: 40,
      item_price: 44.5,
      item_total: 1780,
      product_name: 'Kitchen Organizer',
      quantity: 40,
      price: 44.5,
      amount: 1780,
    },
    {
      id: 'demo-invoice-item-003',
      company_id: DEMO_COMPANY_ID,
      invoice_id: 'demo-invoice-003',
      product_id: 'demo-product-001',
      item_title: 'Food Storage Container',
      item_subtitle: 'Finished product',
      item_quantity: 20,
      item_price: 32,
      item_total: 640,
      product_name: 'Food Storage Container',
      quantity: 20,
      price: 32,
      amount: 640,
    },
    {
      id: 'demo-invoice-item-004',
      company_id: DEMO_COMPANY_ID,
      invoice_id: 'demo-invoice-004',
      product_id: null,
      item_title: 'Custom order setup and material processing',
      item_subtitle: 'Production service for Stone Bridge Supplies',
      item_quantity: 1,
      item_price: 980,
      item_total: 980,
      product_name: 'Custom order setup and material processing',
      quantity: 1,
      price: 980,
      amount: 980,
    },
  ],
  customer_transactions: [
    {
      id: 'demo-transaction-001',
      company_id: DEMO_COMPANY_ID,
      customer_id: 'demo-customer-001',
      type: 'purchase',
      title: 'Invoice 2401',
      amount: 3260,
      date: '2026-12-12',
      status: 'completed',
      paid_amount: 1420,
      linked_invoice_id: 'demo-invoice-001',
      created_at: '2026-12-12T09:30:00.000Z',
    },
    {
      id: 'demo-transaction-002',
      company_id: DEMO_COMPANY_ID,
      customer_id: 'demo-customer-002',
      type: 'payment',
      title: 'Invoice 2402 part payment',
      amount: -1160,
      date: '2026-12-20',
      status: 'completed',
      paid_amount: 0,
      linked_invoice_id: 'demo-invoice-002',
      created_at: '2026-12-20T12:00:00.000Z',
    },
    {
      id: 'demo-transaction-003',
      company_id: DEMO_COMPANY_ID,
      customer_id: 'demo-customer-001',
      type: 'payment',
      title: 'Invoice 2401 part payment',
      amount: -1420,
      date: '2026-12-18',
      status: 'completed',
      paid_amount: 0,
      linked_invoice_id: 'demo-invoice-001',
      created_at: '2026-12-18T12:00:00.000Z',
    },
    {
      id: 'demo-transaction-004',
      company_id: DEMO_COMPANY_ID,
      customer_id: 'demo-customer-002',
      type: 'purchase',
      title: 'Invoice 2402',
      amount: 1780,
      date: '2026-12-15',
      status: 'completed',
      paid_amount: 1160,
      linked_invoice_id: 'demo-invoice-002',
      created_at: '2026-12-15T11:15:00.000Z',
    },
    {
      id: 'demo-transaction-005',
      company_id: DEMO_COMPANY_ID,
      customer_id: 'demo-customer-001',
      type: 'purchase',
      title: 'Invoice 2403',
      amount: 640,
      date: daysAgo(5),
      status: 'completed',
      paid_amount: 640,
      linked_invoice_id: 'demo-invoice-003',
      created_at: timestampDaysAgo(5, '10:20'),
    },
    {
      id: 'demo-transaction-006',
      company_id: DEMO_COMPANY_ID,
      customer_id: 'demo-customer-001',
      type: 'payment',
      title: 'Invoice 2403 payment',
      amount: -640,
      date: daysAgo(5),
      status: 'completed',
      paid_amount: 0,
      linked_invoice_id: 'demo-invoice-003',
      created_at: timestampDaysAgo(5, '11:00'),
    },
    {
      id: 'demo-transaction-007',
      company_id: DEMO_COMPANY_ID,
      customer_id: 'demo-customer-003',
      type: 'purchase',
      title: 'Invoice 2404',
      amount: 980,
      date: daysAgo(3),
      status: 'completed',
      paid_amount: 400,
      linked_invoice_id: 'demo-invoice-004',
      created_at: timestampDaysAgo(3, '14:10'),
    },
    {
      id: 'demo-transaction-008',
      company_id: DEMO_COMPANY_ID,
      customer_id: 'demo-customer-003',
      type: 'payment',
      title: 'Invoice 2404 part payment',
      amount: -400,
      date: daysAgo(2),
      status: 'completed',
      paid_amount: 0,
      linked_invoice_id: 'demo-invoice-004',
      created_at: timestampDaysAgo(2, '09:00'),
    },
  ],
  expenses: [
    {
      id: 'demo-expense-001',
      company_id: DEMO_COMPANY_ID,
      date: '2026-12-08',
      title: 'Electricity - December',
      amount: 720,
      usd_amount: 720,
      type: 'Cash',
      initial: 'Electricity',
      color: null,
      created_at: '2026-12-08T08:00:00.000Z',
    },
    {
      id: 'demo-expense-002',
      company_id: DEMO_COMPANY_ID,
      date: '2026-12-10',
      title: 'PP Resin delivery',
      amount: 1450,
      usd_amount: 1450,
      type: 'Bank transfer',
      initial: 'RawMaterial',
      color: null,
      supplier_name: 'North Star Polymers',
      purchase_invoice_number: 'SUP-761',
      created_at: '2026-12-10T08:00:00.000Z',
    },
    {
      id: 'demo-expense-003',
      company_id: DEMO_COMPANY_ID,
      date: '2026-12-14',
      title: 'Hydraulic press service',
      amount: 280,
      usd_amount: 280,
      type: 'Cash',
      initial: 'Maintenance',
      color: null,
      created_at: '2026-12-14T08:00:00.000Z',
    },
    {
      id: 'demo-expense-004',
      company_id: DEMO_COMPANY_ID,
      date: daysAgo(2),
      title: 'Workshop safety supplies',
      amount: 95,
      usd_amount: 95,
      type: 'Cash',
      initial: 'Other',
      color: null,
      created_at: timestampDaysAgo(2, '08:00'),
    },
    {
      id: 'demo-expense-005',
      company_id: DEMO_COMPANY_ID,
      date: daysAgo(4),
      title: 'Ocean Blue dye replenishment',
      amount: 210,
      usd_amount: 210,
      type: 'Bank transfer',
      initial: 'Dye',
      color: '#2563eb',
      supplier_name: 'Colorworks Syria',
      purchase_invoice_number: 'SUP-774',
      created_at: timestampDaysAgo(4, '08:00'),
    },
    {
      id: 'demo-expense-006',
      company_id: DEMO_COMPANY_ID,
      date: daysAgo(0),
      title: 'Electricity - current billing period',
      amount: 680,
      usd_amount: 680,
      type: 'Cash',
      initial: 'Electricity',
      color: null,
      created_at: timestampDaysAgo(0, '08:00'),
    },
  ],
  employees: [
    {
      id: 'demo-employee-001',
      company_id: DEMO_COMPANY_ID,
      full_name: 'Samir Haddad',
      phone: '+963 944 345 678',
      base_salary: 680,
      hire_date: '2022-03-01',
      is_active: true,
    },
    {
      id: 'demo-employee-002',
      company_id: DEMO_COMPANY_ID,
      full_name: 'Lina Ibrahim',
      phone: '+963 944 456 789',
      base_salary: 590,
      hire_date: '2023-06-15',
      is_active: true,
    },
    {
      id: 'demo-employee-003',
      company_id: DEMO_COMPANY_ID,
      full_name: 'Yousef Khalil',
      phone: '+963 944 678 901',
      base_salary: 625,
      hire_date: '2024-02-10',
      is_active: true,
    },
  ],
  employee_transactions: [
    {
      id: 'demo-employee-transaction-001',
      company_id: DEMO_COMPANY_ID,
      employee_id: 'demo-employee-001',
      type: 'salary',
      amount: 680,
      transaction_date: '2026-12-01',
      note: 'Monthly salary',
      created_at: '2026-12-01T08:00:00.000Z',
    },
    {
      id: 'demo-employee-transaction-002',
      company_id: DEMO_COMPANY_ID,
      employee_id: 'demo-employee-002',
      type: 'salary',
      amount: 590,
      transaction_date: daysAgo(4),
      note: 'Monthly salary',
      created_at: timestampDaysAgo(4, '08:00'),
    },
    {
      id: 'demo-employee-transaction-003',
      company_id: DEMO_COMPANY_ID,
      employee_id: 'demo-employee-001',
      type: 'advance',
      amount: 120,
      transaction_date: daysAgo(7),
      note: 'Advance for personal expenses',
      created_at: timestampDaysAgo(7, '10:00'),
    },
    {
      id: 'demo-employee-transaction-004',
      company_id: DEMO_COMPANY_ID,
      employee_id: 'demo-employee-001',
      type: 'repayment',
      amount: 40,
      transaction_date: daysAgo(2),
      note: 'Advance repayment',
      created_at: timestampDaysAgo(2, '10:00'),
    },
    {
      id: 'demo-employee-transaction-005',
      company_id: DEMO_COMPANY_ID,
      employee_id: 'demo-employee-003',
      type: 'salary',
      amount: 625,
      transaction_date: daysAgo(3),
      note: 'Monthly salary',
      created_at: timestampDaysAgo(3, '08:00'),
    },
  ],
  molds: [
    {
      id: 'demo-mold-001',
      company_id: DEMO_COMPANY_ID,
      type: 'public',
      title: 'Round Food Container - 1L',
      department: 'Packaging',
      icon_type: 'layers',
      status: 'ready',
      code: 'M-104',
      notes: 'Four-cavity production mold',
      clamp_force: '180',
      temperature: 210,
      mold_thickness: '320',
      injection_pressure: '85',
      material_amount: 'PP',
      material_type: 'Polypropylene',
      cooling_time: '14',
      air_time: '2',
      ejector_stroke: '60',
      carriage_stroke: '120',
      created_at: '2026-01-20T08:00:00.000Z',
    },
    {
      id: 'demo-mold-002',
      company_id: DEMO_COMPANY_ID,
      type: 'private',
      customer_name: 'Blue Gate Trading',
      title: 'Custom Storage Lid',
      department: 'Custom orders',
      icon_type: 'gear',
      status: 'maintenance',
      code: 'BG-22',
      created_at: '2026-03-18T08:00:00.000Z',
    },
  ],
  machines: [
    {
      id: 'demo-machine-001',
      company_id: DEMO_COMPANY_ID,
      name: 'Injection Press A',
      machine_name: 'Injection Press A',
      tonnage: 180,
      is_active: true,
      default_hourly_rate: 36,
    },
    {
      id: 'demo-machine-002',
      company_id: DEMO_COMPANY_ID,
      name: 'Injection Press B',
      machine_name: 'Injection Press B',
      tonnage: 240,
      is_active: true,
      default_hourly_rate: 42,
    },
    {
      id: 'demo-machine-003',
      company_id: DEMO_COMPANY_ID,
      name: 'Injection Press C',
      machine_name: 'Injection Press C',
      tonnage: 320,
      is_active: true,
      default_hourly_rate: 48,
    },
  ],
  production_runs: [
    {
      id: 'demo-run-001',
      company_id: DEMO_COMPANY_ID,
      process_type: 'own_stock',
      customer_name: null,
      material_name: 'Polypropylene (PP)',
      input_kg: 96,
      product_name: 'Food Storage Container',
      produced_quantity: 800,
      delivered_quantity: 0,
      machine_name: 'Injection Press A',
      machine_hours: 6,
      machine_charge: 0,
      material_cost: 0,
      run_date: '2026-12-11',
      notes: 'Morning shift',
      created_at: '2026-12-11T08:00:00.000Z',
    },
    {
      id: 'demo-run-002',
      company_id: DEMO_COMPANY_ID,
      process_type: 'customer_material',
      customer_name: 'Blue Gate Trading',
      material_name: 'Customer-owned PP',
      input_kg: 68,
      product_name: 'Custom Storage Lid',
      produced_quantity: 540,
      delivered_quantity: 180,
      machine_name: 'Injection Press B',
      machine_hours: 5.5,
      machine_charge: 198,
      material_cost: 0,
      run_date: daysAgo(6),
      notes: 'Customer resin; first batch approved',
      created_at: timestampDaysAgo(6, '13:00'),
    },
    {
      id: 'demo-run-003',
      company_id: DEMO_COMPANY_ID,
      process_type: 'factory_material_for_client',
      customer_name: 'Stone Bridge Supplies',
      material_name: 'High-density polyethylene (HDPE)',
      input_kg: 74,
      product_name: 'Laundry Basket',
      produced_quantity: 320,
      delivered_quantity: 20,
      machine_name: 'Injection Press C',
      machine_hours: 7,
      machine_charge: 336,
      material_cost: 155,
      run_date: daysAgo(3),
      notes: 'Custom grey color batch',
      created_at: timestampDaysAgo(3, '12:00'),
    },
  ],
  delivery_notes: [
    {
      id: 'demo-delivery-001',
      company_id: DEMO_COMPANY_ID,
      customer_name: 'Cedar Market',
      product_name: 'Kitchen Organizer',
      quantity_kg: 80,
      quantity_pieces: 40,
      delivery_date: '2026-12-15',
      created_at: '2026-12-15T11:30:00.000Z',
      document_number: 3101,
      batch_number: 2,
      production_run_id: 'demo-run-001',
      driver_name: 'Nabil Saleh',
      vehicle_number: 'Aleppo 482731',
    },
    {
      id: 'demo-delivery-002',
      company_id: DEMO_COMPANY_ID,
      customer_name: 'Blue Gate Trading',
      product_name: 'Custom Storage Lid',
      quantity_kg: 36,
      quantity_pieces: 180,
      delivery_date: daysAgo(5),
      created_at: timestampDaysAgo(5, '09:00'),
      document_number: 3102,
      batch_number: 1,
      production_run_id: 'demo-run-002',
      driver_name: 'Nabil Saleh',
      vehicle_number: 'Aleppo 482731',
    },
    {
      id: 'demo-delivery-003',
      company_id: DEMO_COMPANY_ID,
      customer_name: 'Stone Bridge Supplies',
      product_name: 'Laundry Basket',
      quantity_kg: 32,
      quantity_pieces: 20,
      delivery_date: daysAgo(2),
      created_at: timestampDaysAgo(2, '14:00'),
      document_number: 3103,
      batch_number: 1,
      production_run_id: 'demo-run-003',
      driver_name: 'Rami Nasser',
      vehicle_number: 'Homs 593812',
    },
  ],
  customer_material_deposits: [
    {
      id: 'demo-deposit-001',
      company_id: DEMO_COMPANY_ID,
      customer_name: 'Blue Gate Trading',
      material_name: 'Polypropylene (PP)',
      quantity_kg: 120,
      movement_type: 'received',
      movement_date: '2026-12-03',
      notes: 'Customer-owned material',
      created_at: '2026-12-03T09:00:00.000Z',
    },
    {
      id: 'demo-deposit-002',
      company_id: DEMO_COMPANY_ID,
      customer_name: 'Blue Gate Trading',
      material_name: 'Polypropylene (PP)',
      quantity_kg: 68,
      movement_type: 'consumed',
      movement_date: daysAgo(6),
      notes: 'Used for storage-lid production run',
      created_at: timestampDaysAgo(6, '12:00'),
    },
    {
      id: 'demo-deposit-003',
      company_id: DEMO_COMPANY_ID,
      customer_name: 'Blue Gate Trading',
      material_name: 'Polypropylene (PP)',
      quantity_kg: 15,
      movement_type: 'returned',
      movement_date: daysAgo(5),
      notes: 'Unused resin returned to customer',
      created_at: timestampDaysAgo(5, '15:00'),
    },
  ],
  mold_trials: [
    {
      id: 'demo-trial-001',
      company_id: DEMO_COMPANY_ID,
      customer_name: 'Cedar Market',
      mold_name: 'Round Food Container - 1L',
      machine_name: 'Injection Press A',
      amount: 125,
      currency: '$',
      trial_date: '2026-12-09',
      payment_status: 'paid',
      technical_note: 'Cycle time and edge finish accepted',
      created_at: '2026-12-09T12:00:00.000Z',
    },
    {
      id: 'demo-trial-002',
      company_id: DEMO_COMPANY_ID,
      customer_name: 'Stone Bridge Supplies',
      mold_name: 'Custom Storage Lid',
      machine_name: 'Injection Press B',
      amount: 85,
      currency: '$',
      payment_status: 'unpaid',
      trial_date: daysAgo(3),
      technical_note: 'Awaiting customer approval of the revised gate',
      created_at: timestampDaysAgo(3, '15:00'),
    },
  ],
  mold_work_orders: [
    {
      id: 'demo-work-order-001',
      company_id: DEMO_COMPANY_ID,
      work_type: 'maintenance',
      customer_name: 'Blue Gate Trading',
      mold_name: 'Custom Storage Lid',
      invoice_date: daysAgo(2),
      items: [
        {
          id: 'demo-work-item-001',
          description: 'Polish cavity surfaces',
          hours: 3,
          hourly_rate: 24,
          subtotal: 72,
        },
        {
          id: 'demo-work-item-002',
          description: 'Replace guide pins',
          hours: 2,
          hourly_rate: 24,
          subtotal: 48,
        },
      ],
      total_amount: 120,
      created_at: timestampDaysAgo(2, '16:00'),
    },
    {
      id: 'demo-work-order-002',
      company_id: DEMO_COMPANY_ID,
      work_type: 'manufacturing',
      customer_name: 'Stone Bridge Supplies',
      mold_name: 'Laundry Basket - 18L',
      invoice_date: daysAgo(12),
      items: [
        {
          id: 'demo-work-item-003',
          description: 'Cavity machining',
          hours: 18,
          hourly_rate: 30,
          subtotal: 540,
        },
      ],
      total_amount: 540,
      created_at: timestampDaysAgo(12, '10:00'),
    },
  ],
  price_quotes: [
    {
      id: 'demo-quote-001',
      company_id: DEMO_COMPANY_ID,
      document_number: 702,
      title: 'Storage lid production quote',
      intro_text: 'Estimated production cost for a custom storage lid run.',
      customer_name: 'Blue Gate Trading',
      quote_date: daysAgo(8),
      currency: '$',
      exchange_rate: null,
      created_at: timestampDaysAgo(8, '10:00'),
    },
    {
      id: 'demo-quote-002',
      company_id: DEMO_COMPANY_ID,
      document_number: 703,
      title: 'Laundry basket mold service',
      intro_text: 'Mold servicing and a short production trial.',
      customer_name: 'Stone Bridge Supplies',
      quote_date: daysAgo(4),
      currency: '$',
      exchange_rate: null,
      created_at: timestampDaysAgo(4, '11:00'),
    },
  ],
  price_quote_items: [
    {
      id: 'demo-quote-item-001',
      company_id: DEMO_COMPANY_ID,
      price_quote_id: 'demo-quote-001',
      item_name: 'Storage lid - PP, 10,000 pieces',
      machine_name: 'Injection Press B',
      production_hours: 5.5,
      total_kg: 68,
      machine_rent: 198,
      usd_amount: 198,
      note: 'Customer-supplied material',
    },
    {
      id: 'demo-quote-item-002',
      company_id: DEMO_COMPANY_ID,
      price_quote_id: 'demo-quote-002',
      item_name: 'Laundry basket mold maintenance',
      machine_name: 'Injection Press C',
      production_hours: 4,
      total_kg: 74,
      machine_rent: 192,
      usd_amount: 192,
      note: 'Includes setup and trial cycle',
    },
  ],
  invoice_item_returns: [],
  product_stock_adjustments: [
    {
      id: 'demo-product-adjustment-001',
      company_id: DEMO_COMPANY_ID,
      product_id: 'demo-product-001',
      quantity: 32,
      notes: 'Opening stock count correction',
      created_at: timestampDaysAgo(9, '08:30'),
    },
    {
      id: 'demo-product-adjustment-002',
      company_id: DEMO_COMPANY_ID,
      product_id: 'demo-product-002',
      quantity: -6,
      notes: 'Damaged items removed',
      created_at: timestampDaysAgo(2, '08:30'),
    },
  ],
  inventory_stock_adjustments: [
    {
      id: 'demo-stock-adjustment-001',
      company_id: DEMO_COMPANY_ID,
      table_name: 'materials',
      item_id: 'demo-material-001',
      item_name: 'Polypropylene (PP)',
      quantity: 150,
      quantity_kg: 150,
      movement_type: 'receipt',
      notes: 'Supplier delivery SUP-761',
      created_at: timestampDaysAgo(10, '08:00'),
    },
    {
      id: 'demo-stock-adjustment-002',
      company_id: DEMO_COMPANY_ID,
      table_name: 'dyes',
      item_id: 'demo-dye-001',
      item_name: 'Ocean Blue',
      quantity: -4,
      quantity_kg: -4,
      movement_type: 'adjustment',
      notes: 'Cycle-count variance',
      created_at: timestampDaysAgo(3, '08:00'),
    },
  ],
  material_purchase_inventory_history: [],
  customer_material_consumption: [],
  molds_activation_logs: [
    {
      id: 'demo-mold-log-001',
      company_id: DEMO_COMPANY_ID,
      mold_id: 'demo-mold-001',
      date: daysAgo(7),
      duration: '6 hours',
      note: 'Production batch for Blue Gate Trading',
    },
    {
      id: 'demo-mold-log-002',
      company_id: DEMO_COMPANY_ID,
      mold_id: 'demo-mold-002',
      date: daysAgo(2),
      duration: '3 hours',
      note: 'Surface polishing and guide-pin replacement',
    },
  ],
  company_users: [],
};

const clone = <T>(value: T): T => structuredClone(value);
let tables: DemoTables | undefined;
let nextId = 1;

export function resetDemoDatabase(): void {
  tables = clone(baseline);
  nextId = 1;
}

export function getDemoBaselineCount(): Record<string, number> {
  return Object.fromEntries(
    Object.entries(baseline).map(([name, rows]) => [name, rows.length])
  );
}

function getTables(): DemoTables {
  tables ??= clone(baseline);
  return tables;
}

function rowsFor(name: string): DemoRow[] {
  const state = getTables();
  return (state[name] ??= []);
}

function makeRow(table: string, input: DemoRow): DemoRow {
  const row = { ...input };
  row.id ??= `demo-${table}-${nextId++}`;
  row.created_at ??= new Date().toISOString();
  return row;
}

function matchesFilter(row: DemoRow, column: string, expression: string): boolean {
  const [operation, ...parts] = expression.split('.');
  const value = parts.join('.').replace(/^"|"$/g, '');
  const actual = row[column];
  const left = actual == null ? '' : String(actual);
  switch (operation) {
    case 'eq':
      return left === value;
    case 'neq':
      return left !== value;
    case 'gt':
      return Number(left) > Number(value);
    case 'gte':
      return Number(left) >= Number(value);
    case 'lt':
      return Number(left) < Number(value);
    case 'lte':
      return Number(left) <= Number(value);
    case 'is':
      return value === 'null' ? actual == null : String(actual) === value;
    case 'in': {
      const candidates = value
        .replace(/^\(|\)$/g, '')
        .split(',')
        .map((candidate) => candidate.replace(/^"|"$/g, ''));
      return candidates.includes(left);
    }
    case 'like':
    case 'ilike': {
      const pattern = value
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/%/g, '.*')
        .replace(/_/g, '.');
      return new RegExp(`^${pattern}$`, operation === 'ilike' ? 'i' : '').test(left);
    }
    default:
      return true;
  }
}

function filteredRows(url: URL, table: string): DemoRow[] {
  const rows = rowsFor(table).filter((row) =>
    [...url.searchParams.entries()].every(([column, expression]) => {
      if (['select', 'order', 'limit', 'offset', 'on_conflict'].includes(column)) {
        return true;
      }
      if (column === 'or') {
        return expression
          .replace(/^\(|\)$/g, '')
          .split(',')
          .some((filter) => {
            const separator = filter.indexOf('.');
            if (separator < 0) return false;
            return matchesFilter(
              row,
              filter.slice(0, separator),
              filter.slice(separator + 1)
            );
          });
      }
      return matchesFilter(row, column, expression);
    })
  );

  const order = url.searchParams.get('order');
  if (order) {
    const [column, direction] = order.split('.');
    rows.sort((left, right) => {
      const a = left[column];
      const b = right[column];
      const comparison =
        typeof a === 'number' && typeof b === 'number'
          ? a - b
          : String(a ?? '').localeCompare(String(b ?? ''));
      return direction === 'desc' ? -comparison : comparison;
    });
  }

  const offset = Number(url.searchParams.get('offset') ?? 0);
  const rawLimit = url.searchParams.get('limit');
  const limit = rawLimit === null ? undefined : Number(rawLimit);
  return rows.slice(
    offset,
    limit !== undefined && Number.isFinite(limit) ? offset + limit : undefined
  );
}

function cascadeDelete(table: string, deleted: DemoRow[]): void {
  const state = getTables();
  const deletedIds = new Set(deleted.map((row) => String(row.id)));
  if (table === 'invoices') {
    for (const invoice of deleted) {
      const linkedTransactions = rowsFor('customer_transactions').filter(
        (row) => String(row.linked_invoice_id) === String(invoice.id)
      );
      const customerIds = new Set(
        linkedTransactions
          .map((row) => String(row.customer_id ?? ''))
          .filter(Boolean)
      );
      for (const customer of rowsFor('customers')) {
        if (customerIds.has(String(customer.id))) {
          customer.balance =
            Number(customer.balance ?? 0) - Number(invoice.amount ?? 0);
        }
      }
      const invoiceItems = rowsFor('invoice_items').filter(
        (row) => String(row.invoice_id) === String(invoice.id)
      );
      for (const item of invoiceItems) {
        const product = rowsFor('products').find(
          (row) => String(row.id) === String(item.product_id)
        );
        if (product) {
          product.stock =
            Number(product.stock ?? 0) + Number(item.quantity ?? 0);
        }
      }
    }
  }
  const cascades: Record<string, Array<[string, string]>> = {
    invoices: [
      ['invoice_items', 'invoice_id'],
      ['customer_transactions', 'linked_invoice_id'],
      ['invoice_item_returns', 'invoice_id'],
    ],
    employees: [['employee_transactions', 'employee_id']],
    products: [
      ['invoice_items', 'product_id'],
      ['product_stock_adjustments', 'product_id'],
    ],
    customers: [['customer_transactions', 'customer_id']],
    molds: [['molds_activation_logs', 'mold_id']],
  };
  for (const [childTable, foreignKey] of cascades[table] ?? []) {
    state[childTable] = (state[childTable] ?? []).filter(
      (row) => !deletedIds.has(String(row[foreignKey]))
    );
  }
}

function applyRpc(name: string, args: DemoRow): unknown {
  const companyId = String(args.p_company_id ?? DEMO_COMPANY_ID);
  const recordProductMovement = (
    product: DemoRow,
    quantity: number,
    notes: string
  ) => {
    const nextStock = Number(product.stock ?? 0) + quantity;
    if (!Number.isSafeInteger(nextStock) || nextStock < 0) {
      throw new Error('رصيد المنتج يجب أن يكون عدداً صحيحاً غير سالب.');
    }
    if (!quantity) return;
    rowsFor('product_stock_adjustments').push(
      makeRow('product_stock_adjustments', {
        company_id: companyId,
        product_id: String(product.id),
        invoice_item_id: args.p_invoice_item_id ?? null,
        quantity,
        notes,
      })
    );
    product.stock = nextStock;
  };
  const addMovement = (
    table: string,
    row: DemoRow,
    amount: number,
    movementType: string,
    date: string | null,
    notes: string | null
  ) => {
    rowsFor(table).push(
      makeRow(table, {
        company_id: companyId,
        customer_name: args.p_customer_name ?? null,
        material_name: args.p_material_name ?? null,
        item_name: row.name ?? args.p_item_id ?? null,
        table_name: args.p_table_name ?? null,
        item_id: row.id,
        quantity_kg: amount,
        quantity: amount,
        movement_type: movementType,
        movement_date: date ?? new Date().toISOString().slice(0, 10),
        notes,
      })
    );
  };
  const itemTable = String(args.p_table_name ?? 'materials');
  const itemId = String(args.p_item_id ?? args.p_product_id ?? '');
  const item = rowsFor(itemTable).find(
    (row) =>
      String(row.id) === itemId && String(row.company_id) === companyId
  );

  if (
    name === 'record_inventory_material_purchase' ||
    name === 'record_inventory_stock_receipt'
  ) {
    if (!item) throw new Error('Demo inventory item not found.');
    const quantity = Number(args.p_quantity ?? 0);
    item.amount = Number(item.amount ?? 0) + quantity;
    addMovement(
      'inventory_stock_adjustments',
      item,
      quantity,
      'receipt',
      String(args.p_transaction_date ?? ''),
      String(args.p_notes ?? '')
    );
    return null;
  }

  if (name === 'record_inventory_stock_adjustment') {
    if (!item) throw new Error('Demo inventory item not found.');
    const quantity = Number(args.p_new_amount ?? 0);
    const difference = quantity - Number(item.amount ?? 0);
    item.amount = quantity;
    addMovement(
      'inventory_stock_adjustments',
      item,
      difference,
      'adjustment',
      null,
      String(args.p_notes ?? '')
    );
    return null;
  }

  if (name === 'record_product_stock_adjustment') {
    const product = rowsFor('products').find(
      (row) =>
        String(row.id) === String(args.p_product_id) &&
        String(row.company_id) === companyId
    );
    if (!product) throw new Error('Demo product not found.');
    const delta = args.p_delta == null
      ? Number(args.p_new_stock) - Number(product.stock ?? 0)
      : Number(args.p_delta);
    recordProductMovement(product, delta, String(args.p_notes ?? ''));
    return null;
  }

  if (name === 'create_production_run') {
    const inputQuantity = Number(args.p_input_kg ?? 0);
    const material = rowsFor('materials').find(
      (row) =>
        row.name === args.p_material_name &&
        String(row.company_id) === companyId
    );
    if (material) {
      material.amount = Math.max(
        0,
        Number(material.amount ?? 0) - inputQuantity
      );
    }
    let product = rowsFor('products').find(
      (row) =>
        row.name === args.p_product_name &&
        String(row.company_id) === companyId
    );
    if (!product) {
      product = makeRow('products', {
        company_id: companyId,
        name: args.p_product_name,
        stock: 0,
        image: '',
      });
      rowsFor('products').push(product);
    }
    product.stock =
      Number(product.stock ?? 0) + Number(args.p_produced_quantity ?? 0);
    return rowsFor('production_runs').push(
      makeRow('production_runs', {
        ...args,
        company_id: companyId,
        process_type: args.p_process_type,
        customer_name: args.p_customer_name,
        material_name: args.p_material_name,
        input_kg: inputQuantity,
        product_name: args.p_product_name,
        produced_quantity: Number(args.p_produced_quantity ?? 0),
        delivered_quantity: Number(args.p_delivered_quantity ?? 0),
        machine_name: args.p_machine_name,
        run_date: args.p_run_date,
      })
    );
  }

  if (
    name === 'operator_receive_deposit' ||
    name === 'record_customer_material_return' ||
    name === 'record_customer_material_consumption'
  ) {
    const movementType =
      name === 'operator_receive_deposit'
        ? 'received'
        : name.endsWith('return')
          ? 'returned'
          : 'consumed';
    const quantity = Number(args.p_quantity_kg ?? 0);
    const row = makeRow('customer_material_deposits', {
      company_id: companyId,
      customer_name: args.p_customer_name,
      material_name: args.p_material_name,
      quantity_kg: quantity,
      movement_type: movementType,
      movement_date: args.p_movement_date ?? new Date().toISOString().slice(0, 10),
      notes: args.p_notes ?? null,
    });
    rowsFor('customer_material_deposits').push(row);
    return null;
  }

  if (name === 'create_packaged_delivery_note') {
    rowsFor('delivery_notes').push(
      makeRow('delivery_notes', {
        company_id: companyId,
        customer_name: args.p_customer_name,
        product_name: args.p_product_name,
        production_run_id: args.p_production_run_id,
        batch_number: args.p_batch_number,
        packaging_details: args.p_packaging_details,
        quantity_kg: args.p_quantity_kg,
        quantity_pieces: args.p_quantity_pieces,
        driver_name: args.p_driver_name,
        vehicle_number: args.p_vehicle_number,
        delivery_date: args.p_delivery_date,
      })
    );
    return null;
  }

  if (name === 'process_invoice_item_return') {
    const invoiceId = String(args.p_invoice_id);
    const items = Array.isArray(args.p_items)
      ? (args.p_items as DemoRow[])
      : [];
    let total = 0;
    for (const selected of items) {
      const invoiceItem = rowsFor('invoice_items').find(
        (row) =>
          String(row.id) === String(selected.item_id) &&
          String(row.invoice_id) === invoiceId
      );
      if (!invoiceItem) continue;
      const quantity = Number(selected.quantity ?? 0);
      const unitPrice =
        Number(invoiceItem.price ?? 0) ||
        Number(invoiceItem.amount ?? 0) /
          Math.max(1, Number(invoiceItem.quantity ?? 1));
      total += quantity * unitPrice;
      const product = rowsFor('products').find(
        (row) => String(row.id) === String(invoiceItem.product_id)
      );
      if (product) recordProductMovement(product, quantity, `مرتجع فاتورة ${invoiceId}`);
      rowsFor('invoice_item_returns').push(
        makeRow('invoice_item_returns', {
          company_id: companyId,
          invoice_id: invoiceId,
          invoice_item_id: invoiceItem.id,
          quantity,
          amount: quantity * unitPrice,
          note: args.p_note ?? null,
        })
      );
    }
    const invoice = rowsFor('invoices').find(
      (row) => String(row.id) === invoiceId
    );
    if (invoice) invoice.amount = Math.max(0, Number(invoice.amount ?? 0) - total);
    return total;
  }

  if (name === 'super_admin_create_company') {
    const company = makeRow('companies', {
      name: args.p_name,
      slug: args.p_slug,
      logo_url: args.p_logo_url ?? null,
      is_active: true,
      is_demo: true,
    });
    rowsFor('companies').push(company);
    return company;
  }

  if (name === 'get_my_role') return null;
  throw new Error(`RPC "${name}" is not available in the interactive demo.`);
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(data === null ? null : JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function handleDemoFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  let request: Request;
  try {
    request = new Request(input, init);
  } catch {
    request = new Request(String(input), init);
  }
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const bodyText =
    init?.body && typeof init.body === 'string'
      ? init.body
      : await request.clone().text();
  const path = url.pathname;

  if (path.includes('/storage/v1/')) {
    return method === 'DELETE' ? jsonResponse({}) : jsonResponse({ Key: path });
  }
  if (path.includes('/functions/v1/')) {
    return jsonResponse(
      { error: 'External functions are disabled in the interactive demo.' },
      403
    );
  }
  if (!path.includes('/rest/v1/')) {
    return jsonResponse({ message: 'Demo endpoint not found.' }, 404);
  }

  try {
    const resource = path.split('/rest/v1/')[1] ?? '';
    if (resource.startsWith('rpc/')) {
      const args = bodyText ? (JSON.parse(bodyText) as DemoRow) : {};
      return jsonResponse(applyRpc(resource.slice(4), args));
    }

    const table = decodeURIComponent(resource);
    if (!table || table.includes('/')) {
      return jsonResponse({ message: 'Invalid demo table.' }, 404);
    }
    const state = getTables();
    const rows = rowsFor(table);
    const single = request.headers
      .get('Accept')
      ?.includes('application/vnd.pgrst.object+json');
    const wantsRepresentation =
      request.headers.get('Prefer')?.includes('return=representation') ??
      false;

    if (method === 'GET' || method === 'HEAD') {
      const result = filteredRows(url, table);
      if (single) {
        if (result.length !== 1) {
          return jsonResponse(
            { message: 'Expected a single demo record.' },
            406
          );
        }
        return jsonResponse(result[0]);
      }
      if (method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'Content-Range': `0-${result.length - 1}/${result.length}` },
        });
      }
      return jsonResponse(result);
    }

    if (method === 'POST') {
      const payload = bodyText ? JSON.parse(bodyText) : [];
      const items = Array.isArray(payload) ? payload : [payload];
      const inserted = items.map((item) => makeRow(table, item as DemoRow));
      if (url.searchParams.has('on_conflict')) {
        const conflictColumns = url.searchParams
          .get('on_conflict')!
          .split(',');
        for (const candidate of inserted) {
          const existing = rows.find((row) =>
            conflictColumns.every(
              (column) => row[column] === candidate[column]
            )
          );
          if (existing) Object.assign(existing, candidate);
          else rows.push(candidate);
        }
      } else {
        rows.push(...inserted);
      }
      return wantsRepresentation
        ? jsonResponse(single && inserted.length === 1 ? inserted[0] : inserted)
        : jsonResponse(null, 201);
    }

    const matching = filteredRows(url, table);
    if (method === 'PATCH') {
      const patch = bodyText ? (JSON.parse(bodyText) as DemoRow) : {};
      if (table === 'invoices' && patch.amount !== undefined) {
        for (const invoice of matching) {
          const difference =
            Number(patch.amount) - Number(invoice.amount ?? 0);
          const linkedTransactions = rowsFor('customer_transactions').filter(
            (row) => String(row.linked_invoice_id) === String(invoice.id)
          );
          const customerIds = new Set(
            linkedTransactions
              .map((row) => String(row.customer_id ?? ''))
              .filter(Boolean)
          );
          for (const customer of rowsFor('customers')) {
            if (customerIds.has(String(customer.id))) {
              customer.balance =
                Number(customer.balance ?? 0) + difference;
            }
          }
          for (const transaction of linkedTransactions) {
            transaction.amount = Number(patch.amount);
          }
        }
      }
      for (const row of matching) Object.assign(row, patch);
      return wantsRepresentation
        ? jsonResponse(single && matching.length === 1 ? matching[0] : matching)
        : jsonResponse(null, 204);
    }
    if (method === 'DELETE') {
      const matchingIds = new Set(matching.map((row) => row.id));
      const deleted = rows.filter((row) => matchingIds.has(row.id));
      state[table] = rows.filter((row) => !matchingIds.has(row.id));
      cascadeDelete(table, deleted);
      return wantsRepresentation ? jsonResponse(deleted) : jsonResponse(null, 204);
    }

    return jsonResponse({ message: `Method ${method} is not supported.` }, 405);
  } catch (error) {
    return jsonResponse(
      {
        message:
          error instanceof Error ? error.message : 'Demo operation failed.',
      },
      400
    );
  } finally {
    if (['POST', 'PATCH', 'DELETE'].includes(method)) {
      window.dispatchEvent(new Event('demo-data-mutated'));
      void getActiveQueryClient().invalidateQueries({
        queryKey: ['dashboardActivity'],
      });
    }
  }
}
