import os
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import inch
from datetime import datetime

def generate_memo_pdf(violation_id, violation_data, evidence_image_path, output_dir):
    """Generates a detailed PDF e-challan with proper formatting."""
    try:
        pdf_filename = f"challan_{violation_id}.pdf"
        pdf_filepath = os.path.join(output_dir, pdf_filename)
        doc = SimpleDocTemplate(pdf_filepath, pagesize=A4, topMargin=1*inch, bottomMargin=1*inch)
        
        # Create custom styles
        styles = getSampleStyleSheet()
        
        # Title Style
        title_style = ParagraphStyle(
            name='Title',
            parent=styles['Heading1'],
            fontSize=16,
            alignment=1,  # Center
            spaceAfter=20,
            textColor=colors.HexColor('#2E4057'),
            fontName='Helvetica-Bold'
        )
        
        # Header Style
        header_style = ParagraphStyle(
            name='Header',
            parent=styles['Heading2'],
            fontSize=12,
            textColor=colors.HexColor('#2E4057'),
            spaceAfter=6,
            fontName='Helvetica-Bold'
        )
        
        # Normal Text Style
        normal_style = ParagraphStyle(
            name='Normal',
            parent=styles['Normal'],
            fontSize=10,
            textColor=colors.black,
            fontName='Helvetica'
        )
        
        # Bold Style
        bold_style = ParagraphStyle(
            name='Bold',
            parent=styles['Normal'],
            fontSize=10,
            textColor=colors.black,
            fontName='Helvetica-Bold'
        )
        
        # Blue Text Style for plate number
        blue_style = ParagraphStyle(
            name='Blue',
            parent=styles['Normal'],
            fontSize=10,
            textColor=colors.HexColor('#0000FF'),
            fontName='Helvetica-Bold'
        )
        
        story = []
        
        # Header Section
        header_data = [
            [Paragraph("GOVERNMENT OF INDIA", header_style), Paragraph("E-CHALLAN RECEIPT", title_style)],
            [Paragraph("MINISTRY OF ROAD TRANSPORT & HIGHWAYS", normal_style), Paragraph("Traffic Violation Notice", normal_style)]
        ]
        
        header_table = Table(header_data, colWidths=[3.5*inch, 3.5*inch])
        header_table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('BACKGROUND', (0, 0), (0, 0), colors.HexColor('#F8F9FA')),
            ('BACKGROUND', (1, 0), (1, 0), colors.HexColor('#E9ECEF')),
            ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#2E4057')),
        ]))
        
        story.extend([header_table, Spacer(1, 0.3*inch)])
        
        # Challan Information Section
        story.append(Paragraph("CHALLAN INFORMATION", header_style))
        
        timestamp = violation_data['timestamp'] if isinstance(violation_data['timestamp'], datetime) else datetime.now()
        location = violation_data.get('location', 'Not Specified')
        vehicle_id = violation_data.get('vehicle_id', 'N/A')
        plate_text = violation_data.get('plate_text', 'Not Detected')
        
        # Use simple text instead of HTML tags in table data
        challan_data = [
            ["Challan Number:", str(violation_id), "Issue Date:", timestamp.strftime("%d-%m-%Y")],
            ["Vehicle ID:", str(vehicle_id), "Issue Time:", timestamp.strftime("%H:%M:%S IST")],
            ["License Plate:", plate_text, "Location:", location],
        ]
        
        challan_table = Table(challan_data, colWidths=[1.5*inch, 2*inch, 1.2*inch, 2.3*inch])
        challan_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2E4057')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('BACKGROUND', (0, 1), (-1, -1), colors.HexColor('#F8F9FA')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#DEE2E6')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
            ('PADDING', (0, 0), (-1, -1), 6),
            ('TEXTCOLOR', (1, 2), (1, 2), colors.HexColor('#0000FF')),  # Blue for plate text
            ('FONTNAME', (1, 2), (1, 2), 'Helvetica-Bold'),  # Bold for plate text
        ]))
        
        story.extend([challan_table, Spacer(1, 0.3*inch)])
        
        # Violation Details Section
        story.append(Paragraph("VIOLATION DETAILS", header_style))
        
        violation_types = violation_data.get('violation_types', [])
        violation_details = violation_data.get('violation_details', [])
        confidence_scores = violation_data.get('confidence_scores', [])
        
        violation_data_rows = [["Sr.", "Violation Type", "Description", "Fine Amount", "Confidence"]]
        
        for i, v_type in enumerate(violation_types, 1):
            # Get description from violation_details if available
            description = v_type.replace('-', ' ').title()
            fine_amount = 0
            confidence = 0.0
            
            if i-1 < len(violation_details):
                v_detail = violation_details[i-1]
                description = v_detail.get('description', description)
                fine_amount = v_detail.get('charge', 0)
            
            if i-1 < len(confidence_scores):
                confidence = confidence_scores[i-1]
            
            violation_data_rows.append([
                str(i),
                v_type.replace('-', ' ').title(),
                description,
                f"₹{fine_amount}",
                f"{confidence:.1%}"
            ])
        
        violation_table = Table(violation_data_rows, colWidths=[0.4*inch, 1.2*inch, 2.5*inch, 1*inch, 1*inch])
        violation_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2E4057')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('BACKGROUND', (0, 1), (-1, -1), colors.HexColor('#F8F9FA')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#DEE2E6')),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('ALIGN', (2, 1), (2, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 8),
            ('PADDING', (0, 0), (-1, -1), 4),
        ]))
        
        story.extend([violation_table, Spacer(1, 0.2*inch)])
        
        # Fine Calculation Section
        story.append(Paragraph("FINE CALCULATION", header_style))
        
        fine_amounts = violation_data.get('fine_amounts', {})
        base_amount = fine_amounts.get('base_amount', 0)
        discount = fine_amounts.get('discount', 0)
        final_amount = fine_amounts.get('final_amount', base_amount - discount)
        
        fine_data = [
            ["Description", "Amount"],
            ["Base Fine Amount", f"₹{base_amount}"],
            ["Multiple Violation Discount", f"-₹{discount}"],
            ["Final Payable Amount", f"₹{final_amount}"]
        ]
        
        fine_table = Table(fine_data, colWidths=[3*inch, 2*inch])
        fine_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2E4057')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('BACKGROUND', (0, 1), (-1, -2), colors.HexColor('#F8F9FA')),
            ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#E8F5E8')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#DEE2E6')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('PADDING', (0, 0), (-1, -1), 8),
            ('TEXTCOLOR', (1, -1), (1, -1), colors.HexColor('#28A745')),
        ]))
        
        story.extend([fine_table, Spacer(1, 0.3*inch)])
        
        # Payment Information Section
        story.append(Paragraph("PAYMENT INFORMATION", header_style))
        
        payment_info = violation_data.get('payment_info', {})
        due_date = payment_info.get('due_date', datetime.now())
        if isinstance(due_date, str):
            try:
                due_date = datetime.fromisoformat(due_date.replace('Z', '+00:00'))
            except:
                due_date = datetime.now()
        
        is_paid = payment_info.get('is_paid', False)
        days_remaining = (due_date.date() - datetime.now().date()).days
        late_fee = payment_info.get('late_fee', 0)
        
        payment_data = [
            ["Payment Status:", "PAID" if is_paid else "UNPAID"],
            ["Due Date:", due_date.strftime("%d-%m-%Y")],
            ["Days Remaining:", f"{days_remaining} days"],
            ["Late Fee:", f"₹{late_fee}/day after due date"]
        ]
        
        payment_table = Table(payment_data, colWidths=[2*inch, 4*inch])
        payment_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#E8F5E8') if is_paid else colors.HexColor('#FFE6E6')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#DEE2E6')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
            ('PADDING', (0, 0), (-1, -1), 6),
            ('TEXTCOLOR', (1, 0), (1, 0), colors.HexColor('#28A745') if is_paid else colors.HexColor('#DC3545')),
        ]))
        
        story.extend([payment_table, Spacer(1, 0.3*inch)])
        
        # Evidence Section
        if evidence_image_path and os.path.exists(evidence_image_path):
            story.append(Paragraph("VIOLATION EVIDENCE", header_style))
            story.append(Spacer(1, 0.1*inch))
            
            try:
                evidence_img = Image(evidence_image_path, width=5*inch, height=3.5*inch)
                evidence_img.hAlign = 'CENTER'
                story.append(evidence_img)
            except Exception as img_error:
                story.append(Paragraph(f"[Evidence image could not be loaded: {img_error}]", normal_style))
        
        story.append(Spacer(1, 0.3*inch))
        
        # Important Instructions Section
        story.append(Paragraph("IMPORTANT INSTRUCTIONS", header_style))
        
        instructions = [
            "1. This is a system-generated e-challan and does not require signature",
            "2. Payment must be made before the due date to avoid late fees",
            "3. Challan can be paid online via the official traffic portal or at designated banks",
            "4. For disputes, contact the regional traffic authority within 7 days",
            "5. Failure to pay may result in vehicle registration suspension",
            "6. Keep this receipt as proof of payment for future reference"
        ]
        
        for instruction in instructions:
            story.append(Paragraph(instruction, normal_style))
            story.append(Spacer(1, 0.1*inch))
        
        # Footer
        story.extend([
            Spacer(1, 0.3*inch),
            Paragraph("This is a computer-generated document and does not require signature", normal_style),
            Paragraph(f"Generated on: {datetime.now().strftime('%d-%m-%Y %H:%M:%S')}", normal_style),
        ])
        
        # Build PDF
        doc.build(story)
        print(f"  -> 📄 Professional PDF Memo generated: {pdf_filepath}")
        return pdf_filepath

    except Exception as e:
        print(f"[ERROR] Failed to generate PDF memo: {e}")
        import traceback
        traceback.print_exc()
        return None