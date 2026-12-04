// 첫 방문 안내(튜토리얼) 문구·단계 데이터. 순수 데이터라 단위 시험이 가능하다(화면 코드는 guide.js).
const S = (ko, en) => ({ ko, en })
// 장소별 단계. beacon: 목적지 id(집: exit/wardrobe/clawbox, 마을: 건물 id·fountain, 컬렉션: desk), you: 내 머리 위 [나] 화살표, glow: 반짝일 화면 요소 선택자
export const GUIDES = {
  house: [
    { icon: '🏠', title: S('내 집에 오신 걸 환영해요!', 'Welcome home!'), text: S('머리 위에 노란 [나] 표시가 있는 캐릭터가 바로 나예요. 지금은 방 가운데 분홍 러그 위에 서 있어요.', 'The character with the yellow "Me" arrow is you. You are standing on the pink rug in the middle of the room.'), you: true },
    { icon: '🕹️', title: S('움직이는 방법', 'How to move'), text: S('왼쪽 아래 조이스틱을 밀거나, 가고 싶은 곳을 화면에서 탭하면 걸어가요. 화면을 끌면 방을 돌려 볼 수 있어요.', 'Push the joystick, or tap where you want to go. Drag the screen to rotate the view.'), glow: '.vl-joy', pos: 'top' },
    { icon: '👕', title: S('방 안의 물건', 'Things in the room'), text: S('👕 옷장은 옷 꾸미기, 🧰 집게 보관함은 집게 고르기예요. 가까이 다가가면 바로 열려요. 왼쪽 버튼이나 물건을 눌러도 그곳까지 걸어가요.', '👕 Wardrobe = outfits, 🧰 claw case = claws. Walk up to open them, or tap the buttons on the left or the item itself.'), glow: '.side-left', beacon: 'wardrobe' },
    { icon: '🚪', title: S('이제 밖으로 나가 볼까요?', 'Time to go outside!'), text: S('초록 불빛이 켜진 문이 출구예요. 문 앞까지 걸어가면 마을로 나가요!', 'The glowing green door is the exit. Walk to it to head into the village!'), beacon: 'exit', last: S('알겠어요!', 'Got it!') },
  ],
  village: [
    { icon: '🌳', title: S('여기가 마을이에요!', 'Welcome to the village!'), text: S('건물마다 문 앞에 서면 안으로 들어갈 수 있어요. 왼쪽 [이동]을 누르면 가고 싶은 곳을 골라 걸어가요. 발밑에 노란 링이 있는 캐릭터가 나예요.', 'Walk up to any door to go inside, or tap Go to on the left to pick a place. You are the one with the yellow ring.'), you: true },
    { icon: '🗺️', title: S('미니맵', 'Minimap'), text: S('오른쪽 아래 지도에서 내 위치(노란 점)와 건물을 볼 수 있어요. 건물 아이콘을 누르면 그곳까지 걸어가요.', 'The map at the bottom right shows you (yellow dot) and the buildings. Tap a building icon to walk there.'), glow: '.vl-minimap', pos: 'top' },
    { icon: '🏘️', title: S('어떤 건물이 있나요?', 'What is where?'), text: S('🎮 인형뽑기방: 게임 시작\n📚 컬렉션 룸: 도감·보상\n🧱 전시 공방: 인형 쌓기\n🏠 내 집 · 🛍️ 상점 · ✈️ 비행기(비밀의 섬)', '🎮 Arcade: play\n📚 Collection: book & rewards\n🧱 Atelier: build displays\n🏠 Home · 🛍️ Shop · ✈️ Plane (Secret Isle)') },
    { icon: '⛲', title: S('분수에서 인형 소환', 'Summon at the fountain'), text: S('분수 앞에 서면 모은 인형을 마당으로 불러낼 수 있어요. 새 인형이 생기면 ❗가 떠요.', 'Stand at the fountain to call your dolls out to the yard. A ❗ appears when you get a new doll.'), beacon: 'fountain' },
    { icon: '🎮', title: S('첫 게임은 인형뽑기방에서!', 'Your first game!'), text: S('초록 불빛이 켜진 인형뽑기방 문으로 가면 게임을 시작해요. 아래 [게임 시작] 버튼으로 바로 가도 돼요.', 'Head to the glowing Arcade door to start. The Start button below also works.'), beacon: 'arcade', last: S('좋아요!', 'Let\'s go!') },
  ],
  collection: [
    { icon: '📚', title: S('컬렉션 룸', 'Collection Room'), text: S('뽑은 인형이 나라별 부스에 전시돼요. 가운데 통로를 걸으며 구경해 보세요.', 'Your dolls are displayed in booths by country. Stroll down the aisle.'), you: true },
    { icon: '🏆', title: S('부스와 보상', 'Booths & rewards'), text: S('부스 앞 통로 가장자리에 서면 그 나라 도감이 열려요. 같은 인형을 모을수록 더 빛나고, 받을 보상은 ❗로 알려줘요.', 'Stand at a booth edge to open that country\'s book. More copies = more glow. A ❗ marks rewards.'), beacon: 'desk' },
  ],
  atelier: [
    { icon: '🧱', title: S('전시 공방', 'Display Atelier'), text: S('블록을 쌓고 모은 인형을 올려 나만의 전시장을 만들어요. 아래 도구를 골라 시작해요.', 'Stack blocks and place your dolls to build a display. Pick a tool below.'), glow: '.st-tools', pos: 'top' },
    { icon: '👆', title: S('이렇게 해요', 'How it works'), text: S('쌓기: 칸을 탭해 블록 놓기\n인형: 인형을 골라 올려놓기\n지우기·돌리기: 놓은 것을 눌러요\n화면을 끌면 돌려 보고, 📷로 사진을 남겨요.', 'Build: tap a cell\nDolls: pick one and place it\nErase / Rotate: tap what you placed\nDrag to rotate the view; 📷 saves a photo.'), glow: '.st-side', last: S('시작!', 'Start!') },
  ],
}

