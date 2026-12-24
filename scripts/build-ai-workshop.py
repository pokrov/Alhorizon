"""Generate the French beginner course as three classroom PDFs and one handout."""
import json
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.colors import HexColor
root=Path(__file__).resolve().parent.parent
content=json.loads((root/'content/ai-basics-workshop.json').read_text())
for name,file in [('Arial','Arial.ttf'),('ArialBold','Arial Bold.ttf')]:
    pdfmetrics.registerFont(TTFont(name,'/System/Library/Fonts/Supplemental/'+file))
out=root/'output/pdf';out.mkdir(parents=True,exist_ok=True)
W,H=960,540
navy='#101D32';blue='#2563EB';muted='#526176'
def paragraph(c,text,x,top,width,size=20,color=navy,bold=False,leading=None):
    style=ParagraphStyle('p',fontName='ArialBold' if bold else 'Arial',fontSize=size,leading=leading or size*1.35,textColor=HexColor(color))
    p=Paragraph(escape(text),style);_,height=p.wrap(width,500)
    p.drawOn(c,x,top-height)
    return height

def page(c,slide,module,number,total):
    c.setFillColor(HexColor('#F5F7FB'));c.rect(0,0,W,H,fill=1,stroke=0)
    c.setFillColor(HexColor(blue));c.rect(0,H-8,W,8,fill=1,stroke=0)
    paragraph(c,'ALHORIZON  /  PREMIERS PAS AVEC L’IA',40,501,650,11,blue,True)
    paragraph(c,'MODULE '+str(module+1)+' / 3',790,501,130,11,muted,True)
    height=paragraph(c,slide['title'],40,461,880,32,navy,True,37)
    paragraph(c,slide['intro'],40,451-height,875,20,muted,False,27)
    for i,card in enumerate(slide['cards']):
        x=40+i*298
        c.setFillColor(HexColor('#FFFFFF'));c.roundRect(x,115,282,180,12,fill=1,stroke=0)
        c.setFillColor(HexColor('#DCE8FF'));c.roundRect(x+18,258,26,20,5,fill=1,stroke=0)
        paragraph(c,str(i+1),x+26,274,16,11,blue,True)
        paragraph(c,card['title'],x+18,243,247,19,navy,True,24)
        bh=paragraph(c,card['text'],x+18,207,247,18,muted,False,24)
        assert bh<=96, f'Card too long: {card}'
    c.setFillColor(HexColor('#E7EEFC'));c.roundRect(40,43,880,58,10,fill=1,stroke=0)
    h=paragraph(c,slide['takeaway'],55,86,850,15,navy,True,20)
    assert h<=40, slide['takeaway']
    paragraph(c,'COMPRENDRE  /  ESSAYER  /  VÉRIFIER',40,24,760,9,muted)
    paragraph(c,f'{number:02d} / {total:02d}',860,24,65,10,muted,True)
    c.showPage()
all_pdf=canvas.Canvas(str(out/'alhorizon-premiers-pas-ia.pdf'),pagesize=(W,H))
all_pdf.setTitle('Alhorizon - Premiers pas avec l’intelligence artificielle');all_pdf.setAuthor('Alhorizon')
index=0
for m,module in enumerate(content['modules']):
    path=out/(module['slug']+'.pdf');c=canvas.Canvas(str(path),pagesize=(W,H));c.setTitle(module['title']);c.setAuthor('Alhorizon')
    for n,slide in enumerate(module['slides']):
        page(c,slide,m,n+1,len(module['slides']));index+=1;page(all_pdf,slide,m,index,15)
    c.save();print(path.name,path.stat().st_size,'bytes')
all_pdf.save();print('Combined course:',index,'pages')
