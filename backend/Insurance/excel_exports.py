import io
import re
from django.http import HttpResponse
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

import jalali_utils
from forms.models import (
    BuildingInformation,
    MainRegistration,
    PersonInfo,
    Signup,
    TrusteesBoard,
    question,
)
from payment.models import Payment


FORBIDDEN_SHEET_CHARS = re.compile(r'[\\/*?:\[\]]')

HEADER_FILL = PatternFill(start_color='0F4C3A', end_color='0F4C3A', fill_type='solid')
SECTION_FILL = PatternFill(start_color='1E604C', end_color='1E604C', fill_type='solid')
SUBHEADER_FILL = PatternFill(start_color='E2E8F0', end_color='E2E8F0', fill_type='solid')
HEADER_FONT = Font(name='Tahoma', size=10, bold=True, color='FFFFFF')
LABEL_FONT = Font(name='Tahoma', size=10, bold=True, color='0F172A')
BODY_FONT = Font(name='Tahoma', size=10, color='1E293B')
THIN_BORDER = Border(
    left=Side(style='thin', color='CBD5E1'),
    right=Side(style='thin', color='CBD5E1'),
    top=Side(style='thin', color='CBD5E1'),
    bottom=Side(style='thin', color='CBD5E1'),
)


def safe_excel_cell(val):
    if val is None or val == '':
        return '—'
    if isinstance(val, bool):
        return 'بله' if val else 'خیر'
    if isinstance(val, (int, float)):
        return val
    text = str(val)
    if text and text[0] in ('=', '+', '-', '@', '\t', '\r'):
        return "'" + text
    return text


def sanitize_sheet_name(raw_name, used_names):
    cleaned = FORBIDDEN_SHEET_CHARS.sub('_', str(raw_name or 'Sheet')).strip()
    if not cleaned:
        cleaned = 'Sheet'
    base = cleaned[:31]
    candidate = base
    counter = 2
    while candidate in used_names:
        suffix = f'_{counter}'
        candidate = f'{base[: 31 - len(suffix)]}{suffix}'
        counter += 1
    used_names.add(candidate)
    return candidate


def auto_fit_columns(ws, min_width=14, max_width=48):
    for col in ws.columns:
        col_letter = get_column_letter(col[0].column)
        max_len = min_width
        for cell in col:
            val_str = str(cell.value or '')
            if len(val_str) + 4 > max_len:
                max_len = min(max_width, len(val_str) + 4)
        ws.column_dimensions[col_letter].width = max_len


def _write_section_title(ws, row_idx, title, col_span=4):
    ws.merge_cells(start_row=row_idx, start_column=1, end_row=row_idx, end_column=col_span)
    cell = ws.cell(row=row_idx, column=1, value=safe_excel_cell(title))
    cell.fill = SECTION_FILL
    cell.font = HEADER_FONT
    cell.alignment = Alignment(horizontal='right', vertical='center')
    ws.row_dimensions[row_idx].height = 24
    return row_idx + 1


def _write_kv_rows(ws, row_idx, pairs):
    for label, value in pairs:
        c1 = ws.cell(row=row_idx, column=1, value=safe_excel_cell(label))
        c2 = ws.cell(row=row_idx, column=2, value=safe_excel_cell(value))
        c1.fill = SUBHEADER_FILL
        c1.font = LABEL_FONT
        c1.alignment = Alignment(horizontal='right', vertical='center')
        c1.border = THIN_BORDER
        c2.font = BODY_FONT
        c2.alignment = Alignment(horizontal='right', vertical='center', wrap_text=True)
        c2.border = THIN_BORDER
        row_idx += 1
    return row_idx


def _write_table(ws, row_idx, headers, rows):
    for col_idx, h in enumerate(headers, start=1):
        cell = ws.cell(row=row_idx, column=col_idx, value=safe_excel_cell(h))
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal='right', vertical='center')
        cell.border = THIN_BORDER
    ws.row_dimensions[row_idx].height = 22
    row_idx += 1

    if not rows:
        ws.merge_cells(start_row=row_idx, start_column=1, end_row=row_idx, end_column=len(headers))
        empty_cell = ws.cell(row=row_idx, column=1, value='موردی ثبت نشده است')
        empty_cell.font = BODY_FONT
        empty_cell.alignment = Alignment(horizontal='right', vertical='center')
        empty_cell.border = THIN_BORDER
        return row_idx + 1

    for data_row in rows:
        for col_idx, val in enumerate(data_row, start=1):
            cell = ws.cell(row=row_idx, column=col_idx, value=safe_excel_cell(val))
            cell.font = BODY_FONT
            cell.alignment = Alignment(horizontal='right', vertical='center', wrap_text=True)
            cell.border = THIN_BORDER
        row_idx += 1
    return row_idx


def build_insurance_excel_response(queryset):
    wb = Workbook()
    wb.remove(wb.active)
    used_names = set()

    insurances = list(
        queryset.select_related('signup', 'coverage', 'coverage__mosque').order_by('-id')
    )

    if not insurances:
        ws = wb.create_sheet(title='بدون_رکورد')
        ws.views.sheetView[0].rightToLeft = True
        ws.cell(row=1, column=1, value='هیچ بیمه‌نامه‌ای برای خروجی یافت نشد.')
    else:
        for ins in insurances:
            tracking_label = ins.tracking_code or f'Policy_{ins.id}'
            sheet_name = sanitize_sheet_name(tracking_label, used_names)
            ws = wb.create_sheet(title=sheet_name)
            ws.views.sheetView[0].rightToLeft = True

            coverage = getattr(ins, 'coverage', None)
            mosque = getattr(coverage, 'mosque', None) if coverage else None
            signup = getattr(ins, 'signup', None)
            building = (
                BuildingInformation.objects.filter(registration=mosque).order_by('-id').first()
                if mosque
                else None
            )
            trustees = (
                TrusteesBoard.objects.filter(registration=mosque).order_by('-id').first()
                if mosque
                else None
            )
            q_obj = (
                question.objects.filter(registration=mosque).order_by('-id').first()
                if mosque
                else None
            )
            persons = (
                list(PersonInfo.objects.filter(registration=mosque).order_by('id'))
                if mosque
                else []
            )
            payments = list(Payment.objects.filter(insurance_data=ins).order_by('-id'))
            endorsements = list(ins.endorsements.all().order_by('-id'))

            row_idx = 1
            row_idx = _write_section_title(ws, row_idx, '۱. اطلاعات بیمه‌نامه و وضعیت پرونده', 4)
            row_idx = _write_kv_rows(
                ws,
                row_idx,
                [
                    ('شناسه رکورد', ins.id),
                    ('کد رهگیری بیمه‌نامه', ins.tracking_code or '—'),
                    ('وضعیت پرونده', ins.get_status_display()),
                    ('مبلغ حق بیمه (تومان)', ins.premium_quote or 0),
                    ('شناسه تراکنش بانکی', ins.transaction_id or '—'),
                    ('تاریخ ثبت پرونده', jalali_utils.to_jalali_datetime(ins.created_at) if ins.created_at else '—'),
                    ('تاریخ پرداخت', jalali_utils.to_jalali_datetime(ins.payment_date) if ins.payment_date else '—'),
                    ('تاریخ تأیید و صدور', ins.issued_at_jalali or '—'),
                    ('تاریخ شروع پوشش', ins.start_date_jalali or '—'),
                    ('تاریخ انقضا', ins.valid_until_jalali or '—'),
                    ('فایل رسمی بیمه‌نامه', ins.policy_image.name if ins.policy_image else 'بارگذاری نشده'),
                    ('درخواست الحاقیه دارد؟', bool(ins.endorsement_requested)),
                    ('شرح الحاقیه', ins.endorsement_notes or '—'),
                ],
            )
            row_idx += 1

            row_idx = _write_section_title(ws, row_idx, '۲. اطلاعات کاربر ثبت‌کننده', 4)
            row_idx = _write_kv_rows(
                ws,
                row_idx,
                [
                    ('شناسه کاربر', signup.id if signup else '—'),
                    ('نام کاربری', signup.username if signup else '—'),
                    ('ایمیل', signup.email if signup else '—'),
                ],
            )
            row_idx += 1

            row_idx = _write_section_title(ws, row_idx, '۳. مشخصات مسجد', 4)
            row_idx = _write_kv_rows(
                ws,
                row_idx,
                [
                    ('نام مسجد', mosque.mosque_name if mosque else '—'),
                    ('کد مسجد', mosque.mosque_id if mosque else '—'),
                    ('ظرفیت مسجد (نفر)', mosque.mosque_Capacity if mosque else '—'),
                    ('کد پستی', mosque.mosque_postalcode if mosque else '—'),
                    ('نشانی کامل', mosque.mosque_address if mosque else '—'),
                    ('تلفن ثابت مسجد', mosque.mosque_phone if mosque else '—'),
                    ('تلفن همراه نماینده', mosque.created_phone if mosque else '—'),
                    (
                        'تاریخ ثبت مسجد',
                        jalali_utils.to_jalali_date(mosque.create_date) if mosque and mosque.create_date else '—',
                    ),
                ],
            )
            row_idx += 1

            row_idx = _write_section_title(ws, row_idx, '۴. اطلاعات ساختمان مسجد', 4)
            row_idx = _write_kv_rows(
                ws,
                row_idx,
                [
                    ('مساحت کل زمین (مترمربع)', building.total_land_area if building else '—'),
                    ('مساحت کل زیربنا (مترمربع)', building.total_bulding_area if building else '—'),
                    ('نوع کاربری', building.user_type if building else '—'),
                    ('نوع سازه', building.structure_type if building else '—'),
                    ('عمر بنا (سال)', building.structure_age if building else '—'),
                    ('متراژ سازه (مترمربع)', building.structure_meterage if building else '—'),
                ],
            )
            row_idx += 1

            row_idx = _write_section_title(ws, row_idx, '۵. مشخصات هیأت امنا', 4)
            row_idx = _write_kv_rows(
                ws,
                row_idx,
                [
                    ('تعداد اعضای هیأت امنا', trustees.number_TrusteesBoard if trustees else '—'),
                    ('نام و نام خانوادگی رئیس هیأت امنا', trustees.boss_fullname if trustees else '—'),
                    ('کد ملی رئیس هیأت امنا', trustees.boss_nationalcode if trustees else '—'),
                    ('شماره تماس رئیس هیأت امنا', trustees.boss_phone if trustees else '—'),
                    (
                        'تاریخ تولد رئیس هیأت امنا',
                        jalali_utils.to_jalali_date(trustees.boss_birthday) if trustees and trustees.boss_birthday else '—',
                    ),
                    ('نام و نام خانوادگی دبیر هیأت امنا', trustees.secretary_fullname if trustees else '—'),
                    ('کد ملی دبیر هیأت امنا', trustees.secretary_nationalcode if trustees else '—'),
                    ('شماره تماس دبیر هیأت امنا', trustees.secretary_phone if trustees else '—'),
                    (
                        'تاریخ تولد دبیر هیأت امنا',
                        jalali_utils.to_jalali_date(trustees.secretary_birthday)
                        if trustees and trustees.secretary_birthday
                        else '—',
                    ),
                ],
            )
            row_idx += 1

            row_idx = _write_section_title(ws, row_idx, '۶. پرسشنامه ایمنی و مالکیت', 4)
            row_idx = _write_kv_rows(
                ws,
                row_idx,
                [
                    ('بیمه حوادث', bool(q_obj.bimeHavades) if q_obj else '—'),
                    ('داخل رهن', bool(q_obj.dakhelRahn) if q_obj else '—'),
                    ('داخل واگذار', bool(q_obj.dakhelVagozar) if q_obj else '—'),
                    ('خارج مالک', bool(q_obj.kharejMalek) if q_obj else '—'),
                ],
            )
            row_idx += 1

            row_idx = _write_section_title(ws, row_idx, '۷. پوشش‌های بیمه‌ای انتخاب‌شده (Coverage)', 4)
            if coverage:
                row_idx = _write_kv_rows(
                    ws,
                    row_idx,
                    [
                        ('حوادث ناشی از وسایل نقلیه موتوری', bool(coverage.vahanele_motori)),
                        ('جبران هزینه‌های پزشکی', bool(coverage.hazine_pezezhki)),
                        ('خسارت ناشی از جنگ', bool(coverage.jange_az_sanavi)),
                        ('مسئولیت در قبال اشخاص ثالث', bool(coverage.masouliat_ashkhas_sevom)),
                        ('تعدد دیات و دیات غیرمسری', bool(coverage.tedad_diyat)),
                        ('مسئولیت مجری ذیصلاح ساختمان', bool(coverage.masouliat_mojri)),
                        ('تبصره ۱ ماده ۶۶ تأمین اجتماعی', bool(coverage.tabareh_66)),
                        ('تبصره ۶۶ - سقف هر نفر', float(coverage.tabareh_66_person or 0)),
                        ('تبصره ۶۶ - سقف کل سالانه', float(coverage.tabareh_66_total or 0)),
                        ('مأموریت خارج از کارگاه', bool(coverage.mamooriat_kharej)),
                        ('مأموریت خارج - سقف هر نفر', float(coverage.mamooriat_kharej_person or 0)),
                        ('مأموریت خارج - سقف کل سالانه', float(coverage.mamooriat_kharej_total or 0)),
                        ('غرامت دستمزد روزانه', bool(coverage.gharamat_roozane)),
                        ('غرامت روزانه - هر نفر', float(coverage.gharamat_roozane_person or 0)),
                        ('غرامت روزانه - سقف کل', float(coverage.gharamat_roozane_total or 0)),
                        ('هزینه‌های کارشناسی', bool(coverage.hazine_kargoshay)),
                        ('هزینه کارشناسی - هر نفر', float(coverage.hazine_kargoshay_person or 0)),
                        ('هزینه کارشناسی - سقف کل', float(coverage.hazine_kargoshay_total or 0)),
                        ('افزایش ریالی دیه', bool(coverage.die_increase)),
                        ('مدت افزایش دیه (سال)', coverage.get_die_increase_option_display() if coverage.die_increase_option else '—'),
                    ],
                )
            else:
                row_idx = _write_kv_rows(ws, row_idx, [('وضعیت پوشش', 'ثبت نشده')])
            row_idx += 1

            row_idx = _write_section_title(ws, row_idx, '۸. لیست خادمین مسجد', 4)
            row_idx = _write_table(
                ws,
                row_idx,
                ['ردیف', 'شماره خادم', 'نام و نام خانوادگی', 'سمت / نقش'],
                [[idx, p.servan_number, p.fullname_servan, p.person_role] for idx, p in enumerate(persons, start=1)],
            )
            row_idx += 1

            row_idx = _write_section_title(ws, row_idx, '۹. سوابق پرداخت بانکی', 4)
            row_idx = _write_table(
                ws,
                row_idx,
                ['شناسه پرداخت', 'مبلغ (تومان)', 'وضعیت', 'کد پیگیری بانکی (RefID)'],
                [[pay.id, pay.amount, pay.status, pay.ref_id or pay.authority or '—'] for pay in payments],
            )
            row_idx += 1

            row_idx = _write_section_title(ws, row_idx, '۱۰. درخواست‌های الحاقیه', 4)
            _write_table(
                ws,
                row_idx,
                ['شماره الحاقیه', 'نوع تغییر', 'وضعیت', 'شرح درخواست'],
                [
                    [e.endorsement_number or f'#{e.id}', e.get_request_type_display(), e.get_status_display(), e.details]
                    for e in endorsements
                ],
            )
            auto_fit_columns(ws)

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    response = HttpResponse(
        output.getvalue(),
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    response['Content-Disposition'] = 'attachment; filename="mosque_insurances_export.xlsx"'
    return response


def build_all_users_excel_response(signup_queryset=None):
    wb = Workbook()
    wb.remove(wb.active)

    signups = list(
        (signup_queryset if signup_queryset is not None else Signup.objects.all()).order_by('-id')
    )
    signup_ids = [s.id for s in signups]
    mosques = list(
        MainRegistration.objects.filter(registration_id__in=signup_ids)
        .select_related('registration')
        .order_by('-id')
    )
    mosque_ids = [m.id for m in mosques]
    buildings = list(
        BuildingInformation.objects.filter(registration_id__in=mosque_ids)
        .select_related('registration', 'registration__registration')
        .order_by('-id')
    )
    persons = list(
        PersonInfo.objects.filter(registration_id__in=mosque_ids)
        .select_related('registration', 'registration__registration')
        .order_by('id')
    )
    trustees = list(
        TrusteesBoard.objects.filter(registration_id__in=mosque_ids)
        .select_related('registration', 'registration__registration')
        .order_by('-id')
    )
    questions = list(
        question.objects.filter(registration_id__in=mosque_ids)
        .select_related('registration', 'registration__registration')
        .order_by('-id')
    )

    building_by_mosque = {}
    for b in buildings:
        building_by_mosque.setdefault(b.registration_id, b)
    trustees_by_mosque = {}
    for t in trustees:
        trustees_by_mosque.setdefault(t.registration_id, t)
    question_by_mosque = {}
    for q in questions:
        question_by_mosque.setdefault(q.registration_id, q)
    persons_by_mosque = {}
    for p in persons:
        persons_by_mosque.setdefault(p.registration_id, []).append(p)

    # Sheet 1: Master Combined Summary
    ws_summary = wb.create_sheet(title='خلاصه_یکپارچه')
    ws_summary.views.sheetView[0].rightToLeft = True
    summary_rows = []
    for m in mosques:
        b = building_by_mosque.get(m.id)
        t = trustees_by_mosque.get(m.id)
        q = question_by_mosque.get(m.id)
        plist = persons_by_mosque.get(m.id, [])
        servants_text = '، '.join(f'{p.fullname_servan} ({p.person_role})' for p in plist) or '—'
        summary_rows.append(
            [
                m.registration.username if m.registration else '—',
                m.registration.email if m.registration else '—',
                m.mosque_name,
                m.mosque_id,
                m.mosque_Capacity,
                m.mosque_postalcode,
                m.mosque_address,
                m.mosque_phone,
                m.created_phone,
                b.total_land_area if b else '—',
                b.total_bulding_area if b else '—',
                b.structure_type if b else '—',
                b.structure_age if b else '—',
                len(plist),
                servants_text,
                t.boss_fullname if t else '—',
                t.boss_phone if t else '—',
                t.secretary_fullname if t else '—',
                t.secretary_phone if t else '—',
                bool(q.bimeHavades) if q else '—',
                bool(q.dakhelRahn) if q else '—',
                bool(q.dakhelVagozar) if q else '—',
                bool(q.kharejMalek) if q else '—',
            ]
        )
    _write_table(
        ws_summary,
        1,
        [
            'نام کاربری',
            'ایمیل کاربر',
            'نام مسجد',
            'کد مسجد',
            'ظرفیت',
            'کد پستی',
            'نشانی مسجد',
            'تلفن مسجد',
            'موبایل نماینده',
            'مساحت زمین',
            'زیربنای کل',
            'نوع سازه',
            'عمر بنا',
            'تعداد خادمین',
            'لیست خادمین',
            'رئیس هیأت امنا',
            'موبایل رئیس',
            'دبیر هیأت امنا',
            'موبایل دبیر',
            'بیمه حوادث',
            'داخل رهن',
            'داخل واگذار',
            'خارج مالک',
        ],
        summary_rows,
    )
    auto_fit_columns(ws_summary)

    # Sheet 2: Users
    ws_users = wb.create_sheet(title='کاربران')
    ws_users.views.sheetView[0].rightToLeft = True
    _write_table(
        ws_users,
        1,
        ['شناسه', 'نام کاربری', 'ایمیل', 'تعداد مساجد', 'تعداد بیمه‌نامه‌ها'],
        [[s.id, s.username, s.email, s.mosque.count(), s.insurances.count()] for s in signups],
    )
    auto_fit_columns(ws_users)

    # Sheet 3: Mosques
    ws_mosques = wb.create_sheet(title='لیست_مساجد')
    ws_mosques.views.sheetView[0].rightToLeft = True
    _write_table(
        ws_mosques,
        1,
        ['شناسه', 'کاربر', 'نام مسجد', 'کد مسجد', 'ظرفیت', 'کد پستی', 'نشانی', 'تلفن مسجد', 'موبایل نماینده', 'تاریخ ثبت'],
        [
            [
                m.id,
                m.registration.username if m.registration else '—',
                m.mosque_name,
                m.mosque_id,
                m.mosque_Capacity,
                m.mosque_postalcode,
                m.mosque_address,
                m.mosque_phone,
                m.created_phone,
                jalali_utils.to_jalali_date(m.create_date) if m.create_date else '—',
            ]
            for m in mosques
        ],
    )
    auto_fit_columns(ws_mosques)

    # Sheet 4: Buildings
    ws_bldg = wb.create_sheet(title='اطلاعات_ساختمان')
    ws_bldg.views.sheetView[0].rightToLeft = True
    _write_table(
        ws_bldg,
        1,
        ['شناسه', 'کاربر', 'نام مسجد', 'مساحت زمین', 'زیربنای کل', 'نوع کاربری', 'نوع سازه', 'عمر بنا', 'متراژ سازه'],
        [
            [
                b.id,
                b.registration.registration.username if b.registration and b.registration.registration else '—',
                b.registration.mosque_name if b.registration else '—',
                b.total_land_area,
                b.total_bulding_area,
                b.user_type,
                b.structure_type,
                b.structure_age,
                b.structure_meterage,
            ]
            for b in buildings
        ],
    )
    auto_fit_columns(ws_bldg)

    # Sheet 5: Servants
    ws_serv = wb.create_sheet(title='خادمین')
    ws_serv.views.sheetView[0].rightToLeft = True
    _write_table(
        ws_serv,
        1,
        ['شناسه', 'کاربر', 'نام مسجد', 'شماره خادم', 'نام و نام خانوادگی', 'سمت'],
        [
            [
                p.id,
                p.registration.registration.username if p.registration and p.registration.registration else '—',
                p.registration.mosque_name if p.registration else '—',
                p.servan_number,
                p.fullname_servan,
                p.person_role,
            ]
            for p in persons
        ],
    )
    auto_fit_columns(ws_serv)

    # Sheet 6: Trustees
    ws_trust = wb.create_sheet(title='هیأت_امنا')
    ws_trust.views.sheetView[0].rightToLeft = True
    _write_table(
        ws_trust,
        1,
        [
            'شناسه',
            'کاربر',
            'نام مسجد',
            'تعداد اعضا',
            'نام رئیس',
            'کد ملی رئیس',
            'تلفن رئیس',
            'تولد رئیس',
            'نام دبیر',
            'کد ملی دبیر',
            'تلفن دبیر',
            'تولد دبیر',
        ],
        [
            [
                t.id,
                t.registration.registration.username if t.registration and t.registration.registration else '—',
                t.registration.mosque_name if t.registration else '—',
                t.number_TrusteesBoard,
                t.boss_fullname,
                t.boss_nationalcode,
                t.boss_phone,
                jalali_utils.to_jalali_date(t.boss_birthday) if t.boss_birthday else '—',
                t.secretary_fullname,
                t.secretary_nationalcode,
                t.secretary_phone,
                jalali_utils.to_jalali_date(t.secretary_birthday) if t.secretary_birthday else '—',
            ]
            for t in trustees
        ],
    )
    auto_fit_columns(ws_trust)

    # Sheet 7: Questionnaires
    ws_q = wb.create_sheet(title='پرسشنامه_ایمنی')
    ws_q.views.sheetView[0].rightToLeft = True
    _write_table(
        ws_q,
        1,
        ['شناسه', 'کاربر', 'نام مسجد', 'بیمه حوادث', 'داخل رهن', 'داخل واگذار', 'خارج مالک'],
        [
            [
                q.id,
                q.registration.registration.username if q.registration and q.registration.registration else '—',
                q.registration.mosque_name if q.registration else '—',
                bool(q.bimeHavades),
                bool(q.dakhelRahn),
                bool(q.dakhelVagozar),
                bool(q.kharejMalek),
            ]
            for q in questions
        ],
    )
    auto_fit_columns(ws_q)

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    response = HttpResponse(
        output.getvalue(),
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    response['Content-Disposition'] = 'attachment; filename="all_users_mosques_export.xlsx"'
    return response
