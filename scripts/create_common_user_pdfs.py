import sys
from pathlib import Path
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable

def create_employee_handbook(output_path: Path):
    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=letter,
        rightMargin=54,
        leftMargin=54,
        topMargin=54,
        bottomMargin=54
    )
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontSize=22,
        leading=26,
        textColor=colors.HexColor('#1E293B'),
        spaceAfter=6
    )
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontSize=11,
        leading=15,
        textColor=colors.HexColor('#64748B'),
        spaceAfter=14
    )
    h2_style = ParagraphStyle(
        'SectionH2',
        parent=styles['Heading2'],
        fontSize=14,
        leading=18,
        textColor=colors.HexColor('#0F172A'),
        spaceBefore=12,
        spaceAfter=6
    )
    body_style = ParagraphStyle(
        'DocBody',
        parent=styles['Normal'],
        fontSize=10,
        leading=14.5,
        textColor=colors.HexColor('#334155'),
        spaceAfter=8
    )
    bullet_style = ParagraphStyle(
        'DocBullet',
        parent=styles['Normal'],
        fontSize=10,
        leading=14,
        textColor=colors.HexColor('#334155'),
        leftIndent=15,
        spaceAfter=4
    )

    story = []
    
    # Title & Header
    story.append(Paragraph("Employee Handbook & Leave Policy", title_style))
    story.append(Paragraph("Acme Global Technologies • People Operations & Human Resources • Version 2026", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#CBD5E1'), spaceAfter=14))

    # Section 1
    story.append(Paragraph("1. Welcome & Workplace Principles", h2_style))
    story.append(Paragraph("Welcome to Acme Global! We are committed to fostering a supportive, inclusive, and high-performance culture. Every team member is expected to act with integrity, mutual respect, and transparent collaboration. We maintain an open-door policy where concerns, questions, and feedback can be brought directly to managers or HR at any time.", body_style))

    # Section 2
    story.append(Paragraph("2. Working Hours & Flexible Bands", h2_style))
    story.append(Paragraph("Standard full-time employment is 40 hours per week. Core office hours are Monday through Friday, 9:00 AM to 5:00 PM local time. Flexible working bands permit employees to begin their workday between 8:00 AM and 10:00 AM, provided team obligations and core collaboration windows are met.", body_style))
    story.append(Paragraph("• Lunch Breaks: Standard 60-minute unpaid meal break daily.", bullet_style))
    story.append(Paragraph("• Rest Periods: Two optional 15-minute paid rest intervals daily.", bullet_style))

    # Section 3
    story.append(Paragraph("3. Paid Time Off (PTO) & Annual Vacation", h2_style))
    story.append(Paragraph("Full-time employees receive 24 days of paid vacation per calendar year, accrued at the rate of 2.0 days per completed month of active service. PTO may be used for rest, personal matters, or family obligations.", body_style))
    story.append(Paragraph("• Accrual & Carryover: Employees may carry forward up to 5 unused PTO days into the next calendar year. Carried days must be utilized before March 31st.", bullet_style))
    story.append(Paragraph("• Advance Notice: Requests for consecutive time off exceeding 3 days must be submitted through the HR portal at least 2 weeks in advance.", bullet_style))
    story.append(Paragraph("• Public Holidays: Acme observes 11 official national paid holidays annually.", bullet_style))

    # Leave summary table
    table_data = [
        ['Leave Category', 'Annual Allocation', 'Carryover Rules', 'Notice Needed'],
        ['Annual Vacation (PTO)', '24 Days', 'Max 5 days to next year', '2 Weeks Notice'],
        ['Medical & Sick Leave', '12 Days', 'Does not carry over', 'Same-day morning'],
        ['Maternity Leave', '16 Weeks (100% Pay)', 'Consecutive block', '60 Days Notice'],
        ['Paternity Leave', '4 Weeks (100% Pay)', 'Within 6 months of birth', '30 Days Notice'],
        ['Bereavement Leave', 'Up to 5 Days', 'Immediate family', 'Immediate notice']
    ]
    t = Table(table_data, colWidths=[130, 110, 140, 100])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#F1F5F9')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor('#0F172A')),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 8.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F8FAFC')])
    ]))
    story.append(Spacer(1, 6))
    story.append(t)
    story.append(Spacer(1, 10))

    # Section 4
    story.append(Paragraph("4. Sick Leave & Medical Protocol", h2_style))
    story.append(Paragraph("Employees receive 12 paid sick days annually upon joining. Sick leave covers personal illness, medical appointments, and immediate care for dependent family members. If absence exceeds three (3) consecutive days, a signed physician note must be uploaded to HR portal upon return.", body_style))

    # Section 5
    story.append(Paragraph("5. Performance Reviews & Growth", h2_style))
    story.append(Paragraph("Acme conducts biannual performance evaluations in June and December. Reviews evaluate project delivery, teamwork, and personal professional goals. Annual salary adjustments, merit bonuses, and promotions are finalized based on the December review cycle.", body_style))

    doc.build(story)
    print(f"Created: {output_path} ({output_path.stat().st_size} bytes)")


def create_travel_expense_policy(output_path: Path):
    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=letter,
        rightMargin=54,
        leftMargin=54,
        topMargin=54,
        bottomMargin=54
    )
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontSize=22,
        leading=26,
        textColor=colors.HexColor('#1E293B'),
        spaceAfter=6
    )
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontSize=11,
        leading=15,
        textColor=colors.HexColor('#64748B'),
        spaceAfter=14
    )
    h2_style = ParagraphStyle(
        'SectionH2',
        parent=styles['Heading2'],
        fontSize=14,
        leading=18,
        textColor=colors.HexColor('#0F172A'),
        spaceBefore=12,
        spaceAfter=6
    )
    body_style = ParagraphStyle(
        'DocBody',
        parent=styles['Normal'],
        fontSize=10,
        leading=14.5,
        textColor=colors.HexColor('#334155'),
        spaceAfter=8
    )
    bullet_style = ParagraphStyle(
        'DocBullet',
        parent=styles['Normal'],
        fontSize=10,
        leading=14,
        textColor=colors.HexColor('#334155'),
        leftIndent=15,
        spaceAfter=4
    )

    story = []
    
    # Title & Header
    story.append(Paragraph("Company Travel & Expense Guidelines", title_style))
    story.append(Paragraph("Acme Global Technologies • Global Finance & Accounting • Effective 2026", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#CBD5E1'), spaceAfter=14))

    # Section 1
    story.append(Paragraph("1. Purpose & Guiding Principles", h2_style))
    story.append(Paragraph("This policy governs all business-related travel, lodging, meals, and entertainment expenses incurred on behalf of Acme Global. Employees must exercise prudent judgment and treat company expenditures with care. All expenses must be legitimate, reasonable, and substantiated with itemized receipts.", body_style))

    # Section 2
    story.append(Paragraph("2. Flight & Air Travel Standards", h2_style))
    story.append(Paragraph("All air travel must be booked via Acme's corporate travel tool at least 14 days in advance whenever feasible.", body_style))
    story.append(Paragraph("• Domestic & Flights under 6 hours: Standard Economy class.", bullet_style))
    story.append(Paragraph("• International & Flights over 6 continuous hours: Premium Economy eligible.", bullet_style))
    story.append(Paragraph("• Baggage Fees: One standard checked bag is reimbursable on trips lasting over 48 hours.", bullet_style))

    # Section 3
    story.append(Paragraph("3. Lodging & Hotel Allowances", h2_style))
    story.append(Paragraph("Employees should select standard business hotel accommodations (Marriott, Hilton, Hyatt, or equivalent). Maximum nightly caps apply before tax:", body_style))
    story.append(Paragraph("• Standard Cities: Up to $180 per night.", bullet_style))
    story.append(Paragraph("• High-Cost Metros (NYC, SF, London, Tokyo, Singapore): Up to $260 per night.", bullet_style))
    story.append(Paragraph("• Incidentals: High-speed hotel Wi-Fi for business tasks is fully reimbursable.", bullet_style))

    # Expense allowance table
    table_data = [
        ['Expense Category', 'Daily Allowance / Cap', 'Receipt Rule', 'Non-Reimbursable'],
        ['Breakfast', '$15.00 / day', 'Itemized receipt', 'Alcoholic beverages'],
        ['Lunch', '$25.00 / day', 'Itemized receipt', 'Personal toiletries'],
        ['Dinner', '$35.00 / day', 'Itemized receipt', 'Hotel pay-per-view movies'],
        ['Daily Meals Max', '$75.00 / day total', 'Total per diem cap', 'Traffic/parking fines'],
        ['Ride-Share (Uber/Lyft)', 'Standard / Comfort ride', 'Digital receipt', 'Premium luxury cars (Uber Black)'],
        ['Personal Vehicle Mileage', '$0.67 per mile driven', 'Mileage log entry', 'Personal commute to home office']
    ]
    t = Table(table_data, colWidths=[130, 110, 110, 130])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#F1F5F9')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor('#0F172A')),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 8.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F8FAFC')])
    ]))
    story.append(Spacer(1, 6))
    story.append(t)
    story.append(Spacer(1, 10))

    # Section 4
    story.append(Paragraph("4. Submission & Reimbursement Deadlines", h2_style))
    story.append(Paragraph("Expense reports must be submitted through the finance portal within thirty (30) calendar days of trip completion. Receipts are required for any single expenditure of $25 or greater. Approved claims are reimbursed via direct bank deposit within 7 business days of manager sign-off.", body_style))

    doc.build(story)
    print(f"Created: {output_path} ({output_path.stat().st_size} bytes)")


def create_remote_work_guide(output_path: Path):
    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=letter,
        rightMargin=54,
        leftMargin=54,
        topMargin=54,
        bottomMargin=54
    )
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontSize=22,
        leading=26,
        textColor=colors.HexColor('#1E293B'),
        spaceAfter=6
    )
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontSize=11,
        leading=15,
        textColor=colors.HexColor('#64748B'),
        spaceAfter=14
    )
    h2_style = ParagraphStyle(
        'SectionH2',
        parent=styles['Heading2'],
        fontSize=14,
        leading=18,
        textColor=colors.HexColor('#0F172A'),
        spaceBefore=12,
        spaceAfter=6
    )
    body_style = ParagraphStyle(
        'DocBody',
        parent=styles['Normal'],
        fontSize=10,
        leading=14.5,
        textColor=colors.HexColor('#334155'),
        spaceAfter=8
    )
    bullet_style = ParagraphStyle(
        'DocBullet',
        parent=styles['Normal'],
        fontSize=10,
        leading=14,
        textColor=colors.HexColor('#334155'),
        leftIndent=15,
        spaceAfter=4
    )

    story = []
    
    # Title & Header
    story.append(Paragraph("Remote Work & Home Equipment Guide", title_style))
    story.append(Paragraph("Acme Global Technologies • Workplace Experience & IT Infrastructure • 2026", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#CBD5E1'), spaceAfter=14))

    # Section 1
    story.append(Paragraph("1. Remote Work Framework & Eligibility", h2_style))
    story.append(Paragraph("Acme embraces a flexible hybrid and remote workplace model. Employees in eligible technical, design, marketing, and operations roles may work remotely with department manager consent. Remote team members are trusted to manage their schedules productively while remaining accountable for deliverables.", body_style))

    # Section 2
    story.append(Paragraph("2. Home Office Setup Allowance ($500 Stipend)", h2_style))
    story.append(Paragraph("To support an ergonomic and healthy home working environment, all regular full-time remote employees are entitled to a one-time setup stipend of $500.00 USD.", body_style))
    story.append(Paragraph("• Eligible items: Ergonomic desk chair, external computer monitor, laptop stand, keyboard, mouse, desk lighting, and noise-cancelling headset.", bullet_style))
    story.append(Paragraph("• Submission Window: Claims must be submitted with vendor receipts within the first 60 days of starting remote work.", bullet_style))

    # Section 3
    story.append(Paragraph("3. Monthly Internet & Connectivity Reimbursement ($50/mo)", h2_style))
    story.append(Paragraph("Acme automatically provides a recurring monthly connectivity stipend of $50.00 directly on your regular payroll to assist with high-speed home broadband and mobile hotspot costs. No monthly receipt submission is required.", body_style))

    # Equipment & perks table
    table_data = [
        ['Equipment / Benefit', 'Acme Contribution', 'Claim Frequency', 'Ownership'],
        ['Primary Workstation', 'Apple MacBook Pro or Lenovo ThinkPad', 'Every 3 Years Refresh', 'Company Property'],
        ['Home Office Stipend', '$500.00 One-time reimbursement', 'Upon hiring / remote switch', 'Employee Owned'],
        ['Internet / Phone Allowance', '$50.00 Monthly stipend', 'Automated via payroll', 'Direct Subsidy'],
        ['Coworking Pass (Optional)', 'Up to $150 / month credit', 'Monthly expense report', 'With Manager Approval'],
        ['IT Peripherals & Cables', 'Provided directly by IT', 'As needed', 'Company Property']
    ]
    t = Table(table_data, colWidths=[130, 140, 110, 100])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#F1F5F9')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor('#0F172A')),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 8.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F8FAFC')])
    ]))
    story.append(Spacer(1, 6))
    story.append(t)
    story.append(Spacer(1, 10))

    # Section 4
    story.append(Paragraph("4. Core Collaboration Hours", h2_style))
    story.append(Paragraph("To ensure smooth team synergy across distributed time zones, all remote personnel are expected to be available for synchronous communication, team standups, and direct messages between 10:00 AM and 3:00 PM in their designated primary time zone.", body_style))

    # Section 5
    story.append(Paragraph("5. Digital Security & Working in Public Places", h2_style))
    story.append(Paragraph("• VPN Requirement: Connecting from public networks (airports, cafes, hotels) requires Acme's corporate WireGuard VPN.", bullet_style))
    story.append(Paragraph("• Screen Privacy: Privacy screen filters are recommended when working around public view.", bullet_style))
    story.append(Paragraph("• Device Locking: Computers must automatically lock with a password after 5 minutes of inactivity.", bullet_style))

    doc.build(story)
    print(f"Created: {output_path} ({output_path.stat().st_size} bytes)")


if __name__ == "__main__":
    out_dir = Path("backend/data/samples")
    out_dir.mkdir(parents=True, exist_ok=True)
    
    p1 = out_dir / "Employee_Handbook_and_Leave_Policy.pdf"
    p2 = out_dir / "Company_Travel_and_Expense_Guidelines.pdf"
    p3 = out_dir / "Remote_Work_and_Equipment_Guide.pdf"
    
    create_employee_handbook(p1)
    create_travel_expense_policy(p2)
    create_remote_work_guide(p3)
    print("All 3 common user PDFs generated successfully!")
