node t_look.js $2 "${3:-{\}}" lk && v/bin/python -c "
from PIL import Image
S=Image.new('RGB',(3*560,2*347),'white')
for k in range(6):S.paste(Image.open(f'lk_{k}.png').resize((560,347)),((k%3)*560,(k//3)*347))
S.save('eye3/$1.png')"
