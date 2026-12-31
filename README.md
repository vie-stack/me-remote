# MeRemote

Danh sách của mục **Sản phẩm** trong ứng dụng MeRemote. Ứng dụng tự tải danh sách mỗi ngày một lần; danh sách trống thì mục này không hiện.

*English below.*

## Chỉ sửa một tệp: `sources.json`

Mở `sources.json`, bấm cây bút, sửa, rồi **Commit changes**. Khoảng một phút sau GitHub tự làm lại hai danh sách:

- `products-vn.json`: Việt Nam, sàn Shopee
- `products-world.json`: các nước khác, sàn AliExpress

Đừng sửa tay hai tệp đó: lần chạy sau sẽ ghi đè. Sửa sai thì danh sách cũ vẫn giữ nguyên, và có một **issue** nói sai ở đâu.

## Trong `sources.json` có gì

Mỗi thị trường (`vn`, `world`) có:

| Mục | Nghĩa |
| --- | --- |
| `countries` | Các nước thuộc thị trường này. `"*"` là mọi nước còn lại |
| `affiliate` | Mã tiếp thị và công tắc. Shopee đang bật (`true`), AliExpress đang tắt. **Để `false` tới khi sàn duyệt ứng dụng này làm kênh của bạn** |
| `pictures` | Cho app tải ảnh sản phẩm và ảnh gian hàng thẳng từ sàn. **Để `false` tới khi đã xem điều khoản dùng ảnh trong ứng dụng** |
| `upgrades` | Hàng **Nâng cấp cho TV nhà bạn**: app tự chọn trên máy theo TV đã thêm, mở trang tìm kiếm. `false` là bỏ hàng này |
| `brands` | Phần **Thương hiệu** |
| `picks` | Món bạn chọn tay |
| `searches` | Thẻ mở trang tìm kiếm trên Shopee Mall |
| `kinds`, `search` | Cách máy tự chọn khi đã có khoá API |

### Thương hiệu

```json
{ "id": "hieu-mau", "name": "Hiệu mẫu", "vi": "Google TV", "en": "Google TV", "address": "https://shopee.vn/ten-gian-hang", "checked": "2027-01-05" }
```

`address` là trang gian hàng. Muốn mở trang tìm kiếm thay cho gian hàng thì bỏ `address`, ghi `"words": "TV Hiệu mẫu"`; muốn đổi lại cũng vậy. `vi` và `en` là loại máy, hai ba chữ. Tên viết bằng chữ, cạnh một hình tròn có chữ cái đầu. **Không đưa logo vào app hay kho này**: logo là nhãn hiệu của hãng.

Gian hàng có thể hiện ảnh của chính nó, do API của Shopee đưa ra: ghi thêm `"shop": "<số của shop>"` cạnh `address`. Cần khoá API và `"pictures": true`. Hãng mở trang tìm kiếm luôn hiện chữ cái.

### Chọn tay một món

Chép vào giữa `[` và `]` của `picks` → `products`; hai món cách nhau bằng dấu phẩy:

```json
{ "name": "Giá treo TV mẫu", "kind": "mount", "address": "https://shopee.vn/Ten-mon-i.000000.000000", "mall": true, "checked": "2027-01-05" }
```

1. Mở trang món đó trên Shopee, chép địa chỉ trên trình duyệt (không phải link rút gọn).
2. **Xem shop có nhãn Mall**, rồi mới ghi `"mall": true`. Shop không có nhãn Mall thì không nhận.
3. `kind` là một trong `tv`, `mount`, `hdmi`, `box`: lấy hình vẽ và câu giới thiệu của loại đó.
4. `checked` là ngày bạn mở xem. Để trống `""` thì món nằm chờ, chưa hiện.

Với AliExpress (`world`): địa chỉ dạng `https://www.aliexpress.com/item/000.html`, không có `mall`, thêm `"countries": ["US", "DE"]` là các nước gửi tới được. Bỏ mọi món chọn tay cùng lúc: `"on": false` trong `picks`.

### Thẻ tìm kiếm

App mở đúng một dạng địa chỉ, luôn chỉ tìm trong Shopee Mall:
`https://shopee.vn/search?keyword=<chữ>&officialMall=true`

Mỗi thẻ là một nhu cầu (`TV 55 inch`, `Loa thanh`), không phải một hãng: hãng đã ở phần Thương hiệu. Thẻ chỉ có tên và hình vẽ của app (`tv`, `stand`, `cable`, `sound`, `tv-box` có hình riêng; TV vẽ đúng cỡ khi `words` kết thúc bằng `55 inch`). `words` là chữ để tìm, `hidden` là `true` thì không đưa vào danh sách. `kind` (không bắt buộc) là loại ở `kinds`: khi API đã tìm được món thật của loại đó, món thật thay cho thẻ tìm kiếm. Thẻ `box` (TV box) đang ẩn tới khi có người xem lại trang tìm của nó; xem xong thì xoá dòng `"hidden": true`.

`drawing` là một hình có sẵn trong app: `remote`, `infrared`, `tv-box`, `tv`, `plug`, `light`, `cable`, `stand`, `battery`, `keyboard`, `fan`, `air`, `sound`, `other`.

## Ngày

| | Còn hiện sau ngày `checked` |
| --- | --- |
| Gian hàng, món chọn tay | 60 ngày |
| Thẻ và thương hiệu mở trang tìm kiếm | 180 ngày |
| Món máy tự chọn | 14 ngày, máy tự làm mới |

Quá ngày thì tự mất. Mỗi tháng mở lại các link, đúng thì sửa `checked` thành hôm nay.

## Bỏ một món hay một shop

- `shutOut` → `products`: số của món (số cuối trong địa chỉ `-i.<shop>.<món>`), ví dụ `["1234567"]`.
- `shutOut` → `shops`: số của shop.
- `shutOut` → `words`: chữ không được có trong tên. Danh sách chữ cấm có sẵn (IPTV, "xem miễn phí", "trọn đời", hàng cũ, đồ trẻ em, thuốc…) ở `words.mjs`.
- Gỡ gấp tất cả: để `brands`, `picks` → `products`, `searches` → `cards` là `[]` và mọi `most` là `0`. **Đừng xoá tệp danh sách**: máy đã có danh sách cũ sẽ giữ nó tới hết hạn.

App có thể mất tới một ngày mới thấy thay đổi.

## Bật tự chọn bằng API (không bắt buộc)

Không có khoá thì mọi thứ trên vẫn chạy.

**Shopee:** đăng nhập [affiliate.shopee.vn](https://affiliate.shopee.vn), tìm trang **Open API**, xin quyền và chờ Shopee duyệt. Được duyệt thì có App ID và Secret.

**AliExpress:** đăng ký ở [portals.aliexpress.com](https://portals.aliexpress.com), tạo ứng dụng ở [open.aliexpress.com](https://open.aliexpress.com), lấy App Key, App Secret và một Tracking ID.

Trong repo này: **Settings → Secrets and variables → Actions → New repository secret**:

| Tên | |
| --- | --- |
| `SHOPEE_APP_ID`, `SHOPEE_APP_SECRET` | Shopee |
| `ALIEXPRESS_APP_KEY`, `ALIEXPRESS_APP_SECRET`, `ALIEXPRESS_TRACKING_ID` | AliExpress |

Không ghi khoá vào bất cứ tệp nào, không gửi khoá cho ai. Khoá lộ thì đổi khoá mới ở sàn.

Mỗi sáng máy hỏi API, chỉ lấy shop Mall (Shopee), điểm cao, bán đủ nhiều, đúng loại, không có chữ cấm. Món đang có thì giữ nguyên chỗ khi vẫn đạt. API lỗi, trả lời lạ, hoặc hơn nửa danh sách mất cùng lúc thì danh sách cũ giữ nguyên và có issue.

## Chạy tay

**Actions → Make the lists → Run workflow.** Đánh dấu `accept` khi issue nói hơn nửa danh sách sẽ mất và bạn thấy vậy là đúng.

## Nhắc việc

- Mỗi thứ Hai có một issue nếu link Lazada mất sản phẩm, món sắp hết hạn, hoặc link 28 ngày chưa ai mở. Máy không bao giờ mở link tiếp thị, vì sàn cấm máy bấm; Shopee lại trả lời như nhau cho cả món đã mất. Các link đó bạn mở bằng tay.
- GitHub tắt lịch chạy của repo công khai sau 60 ngày không hoạt động. Sau 45 ngày không có ai sửa gì sẽ có issue nhắc. Đã bị tắt thì vào **Actions**, chọn từng workflow, bấm **Enable workflow**.

---

## In English

The lists behind the section **Products** of the app MeRemote. The app fetches its list once a day; with an empty one it does not show the section.

**Edit one file: `sources.json`.** About a minute after a commit GitHub makes both lists again: `products-vn.json` (Vietnam, Shopee) and `products-world.json` (every other country, AliExpress). Never edit those two by hand. After a mistake the old lists stay, and an issue says what is wrong.

Each market has:

- `countries`: which are in it; `"*"` is every other one.
- `affiliate`: the code and its switch. Shopee's is on (`true`), AliExpress's is off. **Leave it `false` until the shop has approved this app as your channel.**
- `pictures`: lets the app load the pictures of products and of brands' stores straight from the shop. **Leave it `false` until the terms were checked for use in an app.**
- `upgrades` (Vietnam): the row **Upgrades for your TV**, which the app makes on the phone from the TVs added there; `false` takes it away.
- `brands`: `id`, `name`, the kind of devices in `vi` and `en` (two or three words), `checked`, and either `address` (a store's page) or `words` (a search in Shopee Mall). One may take the place of the other at any time. Beside the name the app shows its first letter. No logo goes into the app or this repository. With `shop` (the number of the store), an API key and `pictures` on, the card shows the store's own picture as Shopee's API gives it; a brand that opens a search keeps the letter.
- `picks`: products chosen by hand: `name`, `kind` (`tv`, `mount`, `hdmi`, `box`), the plain `address` of the product, `checked`, and for Shopee `"mall": true` once you saw the Mall mark of its shop; no other shop is taken. For AliExpress `countries` in place of `mall`. `"on": false` drops them all.
- `searches`: cards that open a search in Shopee Mall, always in the one form shown above. Each is a need (`55-inch TVs`), not a brand, with a name and a drawing alone. `words`, `hidden`, and `kind` if wanted: a real product of that kind from the API takes the place of the card. The card for TV boxes is hidden until somebody has looked through its search.
- `kinds` and `search`: how products are chosen once there is an API key.

**Days.** After `checked`, a store or a pick shows for 60 days, a search for 180, a product from the API for 14, which the job renews. `checked` left empty: it waits and does not show. Open the links each month and set the day.

**To shut something out:** `shutOut` takes the numbers of `products` and `shops`, and `words` that may not stand in a name. The words that always are out stand in `words.mjs`. To take all down at once, empty `brands`, `picks` and `searches` and set each `most` to `0`. Do not delete the lists: phones that have the old one would keep it until its last day.

**API keys (not needed).** Shopee: log in at affiliate.shopee.vn, page Open API, ask for access and wait for the approval. AliExpress: join at portals.aliexpress.com and create an app at open.aliexpress.com. Put the keys under **Settings → Secrets and variables → Actions**, by the names in the table above, and nowhere else.

**By hand:** Actions → Make the lists → Run workflow. `accept` takes a list even where more than half of it goes.

**Reminders.** On Mondays one issue lists dead Lazada links, what ends soon and links nobody opened for 28 days. No affiliate link is ever opened by a script: the shops forbid it. GitHub stops scheduled runs of a public repository after 60 days without activity; an issue tells you after 45 days without a change by a person. If they were stopped, turn each workflow on again under Actions.

**The files.** `read.mjs`: the reader, the same as in the app. `cases.json`: what both are held to. `make.mjs`: makes the lists; `shopee.mjs` and `aliexpress.mjs` ask the shops, and another source is one more file like them. `check.mjs`: the check. Try them with `node make.mjs vn`, `node check.mjs` and `node --test`.
