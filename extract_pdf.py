import PyPDF2

pdf_path = r'c:\Rahul\Rahul\backup\2\linkshield[pro]\Linkshield (2).pdf'
output_path = r'c:\Rahul\Rahul\backup\2\linkshield[pro]\pdf_content.md'

f = open(pdf_path, 'rb')
r = PyPDF2.PdfReader(f)

lines = []
lines.append(f'# PDF Content\nTotal pages: {len(r.pages)}\n\n')

for i in range(len(r.pages)):
    lines.append(f'\n---\n## PAGE {i+1}\n\n')
    text = r.pages[i].extract_text()
    if text:
        lines.append(text)
    else:
        lines.append('(no text extracted)')

f.close()

with open(output_path, 'w', encoding='utf-8') as out:
    out.write(''.join(lines))

print(f"Done! Written to {output_path}")
