"""Build chapter 1 (Cơ sở lý thuyết) into the document.

Content is authored here in the study-template's presentation style; the factual
material (definition, pros/cons, comparisons, components, tooling, libraries,
npm/GitHub figures, references) comes from chapter 1 of the project and the
verification already done for it.
"""

from pathlib import Path

from docx_kit import BODY_PT, ReportBuilder
from docx.shared import Cm

FIG_DIR = Path(r"D:\CNTT\NestJs Project\_tmp_assets\figs")

CH1_SUMMARY = (
    "Chương này trình bày những vấn đề lý thuyết nền tảng phục vụ cho việc xây dựng ứng dụng web/API "
    "bằng mã nguồn mở NestJS, gồm: khái niệm và đặc điểm nổi bật của framework, ưu điểm và nhược điểm, "
    "kiến trúc và các thành phần cốt lõi, vòng đời xử lý một yêu cầu HTTP, các công cụ hỗ trợ lập trình "
    "và các giải pháp kỹ thuật thường dùng trong đồ án."
)


def build_ch1(b: ReportBuilder, page_break=True):
    b.chapter_title("CHƯƠNG 1: CƠ SỞ LÝ THUYẾT", page_break=page_break)
    b.body(CH1_SUMMARY, indent_cm=0.0, align="justify", space_after=6)

    # ---------------- 1.1 ----------------
    b.heading(1, "1.1. Khái niệm NestJS và các đặc điểm nổi bật")

    b.heading(2, "1.1.1. Khái niệm NestJS")
    b.body(
        "NestJS (thường gọi tắt là Nest) là framework phía máy chủ (backend) mã nguồn mở, xây dựng trên nền "
        "tảng Node.js và viết hoàn toàn bằng TypeScript. Framework cung cấp bộ khung kiến trúc rõ ràng để phát "
        "triển ứng dụng dễ mở rộng, dễ bảo trì và dễ kiểm thử. NestJS lấy cảm hứng từ **Angular** (tổ chức mã "
        "nguồn theo module, cơ chế tiêm phụ thuộc) và **Spring Boot** (service, controller, logic nghiệp vụ), "
        "nên phù hợp với cả dự án nhỏ lẫn hệ thống lớn làm việc theo nhóm."
    )
    b.body(
        "NestJS được phát hành theo giấy phép MIT nên có thể dùng miễn phí cho học tập, nghiên cứu và thương "
        "mại. Kho mã nguồn NestJS được khởi tạo từ năm 2017 và hiện có hơn 77.000 lượt yêu thích (star), hơn "
        "8.600 fork và hơn 22.800 lần commit."
    )

    b.heading(2, "1.1.2. Các đặc điểm nổi bật của NestJS")
    for item in [
        "**Viết hoàn toàn bằng TypeScript** nhưng vẫn hỗ trợ JavaScript thuần thông qua Babel; tận dụng được "
        "kiểu dữ liệu tĩnh, decorator và các tính năng hiện đại của ngôn ngữ.",
        "**Kiến trúc hướng module** (modular architecture) giúp chia ứng dụng thành các khối chức năng độc lập, "
        "rõ ràng về trách nhiệm và dễ tái sử dụng.",
        "**Tích hợp chặt chẽ với Express hoặc Fastify** – hai thư viện HTTP phổ biến của Node.js – thông qua cơ "
        "chế HTTP adapter, cho phép linh hoạt chuyển đổi mà không phải viết lại mã nguồn.",
        "**Hỗ trợ xây dựng nhiều loại API**: RESTful API, GraphQL, WebSocket và Microservices, kể cả các kiến "
        "trúc lai (hybrid).",
        "**Có sẵn cơ chế Dependency Injection (DI)** và IoC Container, giúp quản lý các thành phần của ứng dụng "
        "một cách tự động và lỏng lẻo hơn.",
        "**Hệ sinh thái mở rộng mạnh**: @nestjs/config, @nestjs/typeorm, @nestjs/jwt, @nestjs/passport, "
        "@nestjs/graphql, @nestjs/swagger… được chính nhóm phát triển NestJS duy trì.",
        "**Công cụ dòng lệnh Nest CLI** hỗ trợ khởi tạo dự án, sinh tự động module, controller, service, "
        "middleware… giúp thống nhất cấu trúc mã nguồn trong toàn bộ dự án.",
        "**Tài liệu chính thức đầy đủ** và cộng đồng phát triển mạnh, thuận lợi cho việc học tập và trao đổi khi "
        "gặp lỗi.",
    ]:
        b.list_item(item, indent_cm=0.9, hanging_cm=0.5, size_pt=13)
    b.body(
        "Theo thống kê của npm, gói nhân **@nestjs/core** đạt khoảng **25,3 triệu lượt tải mỗi tuần** (tuần "
        "17–23/11/2026), so với khoảng **209,6 triệu lượt/tuần** của express – cho thấy NestJS là một trong những "
        "lựa chọn phổ biến nhất khi phát triển backend bằng Node.js và TypeScript."
    )

    # ---------------- 1.2 ----------------
    b.heading(1, "1.2. Ưu điểm và nhược điểm của NestJS")

    b.heading(2, "1.2.1. Ưu điểm")
    b.body("Những ưu điểm nổi bật của NestJS trong thực tế gồm:")
    for item in [
        "**Cấu trúc rõ ràng, dễ bảo trì**: mỗi chức năng được tổ chức thành một module độc lập gồm Controller, "
        "Service, DTO, Entity… Nhờ vậy, khi cần thêm, sửa hay xoá một chức năng, lập trình viên chỉ cần làm việc "
        "trong phạm vi module đó thay vì tìm kiếm trong toàn bộ mã nguồn.",
        "**Hỗ trợ TypeScript mạnh mẽ**: kiểm tra kiểu dữ liệu ngay khi biên dịch giúp phát hiện sớm lỗi, tự động "
        "gợi ý mã lệnh (IntelliSense) và giảm thiểu các lỗi khó truy vết ở thời điểm chạy.",
        "**Dependency Injection và khả năng kiểm thử tốt**: các thành phần được tiêm phụ thuộc thay vì tự khởi "
        "tạo, nên dễ thay thế bằng đối tượng giả lập (mock) khi viết unit test. NestJS còn hỗ trợ sẵn bộ công cụ "
        "kiểm thử thông qua gói @nestjs/testing.",
        "**Kiến trúc có khả năng mở rộng** (scalable): module hoá giúp dự án lớn lên mà không trở nên hỗn loạn; "
        "hỗ trợ microservices, hàng đợi, cache, GraphQL… khi nhu cầu tăng cao.",
        "**Hệ sinh thái tích hợp sẵn và tài liệu tốt**: không phải tự ghép nhiều thư viện rời rạc; các gói "
        "@nestjs/* được thiết kế để hoạt động cùng nhau, cú pháp thống nhất.",
        "**Hiệu năng cao**: nhờ chạy trên Node.js với mô hình I/O bất đồng bộ, non-blocking, có thể chịu tải lớn. "
        "Khi cần tối ưu hơn nữa, có thể chuyển sang HTTP adapter Fastify hoặc Node adapter.",
        "**Cộng đồng lớn**, nhiều ví dụ mẫu và giải pháp có sẵn, giúp rút ngắn thời gian học và khắc phục lỗi.",
    ]:
        b.list_item(item, indent_cm=0.9, hanging_cm=0.5)

    b.heading(2, "1.2.2. Nhược điểm")
    b.body("Bên cạnh những ưu điểm, NestJS cũng tồn tại một số hạn chế cần lưu ý:")
    for item in [
        "**Đường cong học tập tương đối dốc**: người mới phải nắm đồng thời TypeScript, decorator, Dependency "
        "Injection, module và cơ chế vòng đời yêu cầu – những khái niệm chưa quen với lập trình viên chỉ biết "
        "JavaScript cơ bản hoặc Express.",
        "**Cảm giác nặng nề với bài toán nhỏ**: dù chỉ cần vài API đơn giản, vẫn phải tạo module, controller, "
        "service, DTO… khiến mã nguồn dài hơn so với Express thuần.",
        "**Nhiều abstraction che lấp nền tảng**: việc lạm dụng decorator, interceptor, guard có thể làm khó hiểu "
        "luồng chạy thực tế, đặc biệt khi gỡ lỗi (debug).",
        "**Số lượng abstraction và phụ thuộc bên thứ ba nhiều**: một dự án thực tế thường cần hàng chục gói npm, "
        "kéo theo nhu cầu quản lý phiên bản và rủi ro phụ thuộc chéo.",
        "**Tiêu tốn bộ nhớ và thời gian khởi động** nhiều hơn so với các thư viện HTTP tối giản.",
        "**Không có sẵn toàn bộ tính năng của ORM hay bảo mật**: Nest chỉ định nghĩa kiến trúc, các phần như ánh "
        "xạ cơ sở dữ liệu hay xác thực vẫn phải tích hợp thêm thư viện bên ngoài.",
        "**Chất lượng tài liệu phụ thuộc phiên bản**: ví dụ và hướng dẫn trên mạng có thể lỗi thời so với phiên "
        "bản đang dùng, cần đối chiếu tài liệu chính thức.",
    ]:
        b.list_item(item, indent_cm=0.9, hanging_cm=0.5)

    b.caption("Bảng 1.1. Tổng hợp ưu điểm và nhược điểm của NestJS")
    b.table(
        [
            ["Tiêu chí", "Ưu điểm", "Nhược điểm"],
            ["Kiến trúc", "Modular, tách biệt trách nhiệm rõ ràng, dễ mở rộng", "Phải tạo nhiều tệp cho một chức năng nhỏ"],
            ["Học tập", "Tài liệu đầy đủ, nhiều ví dụ mẫu", "Yêu cầu biết TypeScript, decorator, DI"],
            ["Hiệu năng", "Nhanh nhờ Node.js I/O bất đồng bộ; đổi được adapter", "Khởi động vài trăm ms, tốn RAM hơn Express"],
            ["Bảo trì", "Cấu trúc thống nhất, dễ định vị lỗi", "Nhiều abstraction, khó debug với người mới"],
            ["Kiểm thử", "DI cho phép mock dễ dàng, @nestjs/testing hỗ trợ sẵn", "Cần hiểu thêm vòng đời module để test tích hợp"],
            ["Hệ sinh thái", "Nhiều gói @nestjs/* do chính đội ngũ duy trì", "Nhiều phụ thuộc, phải quản lý phiên bản"],
        ],
        size_pt=11,
    )

    # ---------------- 1.3 ----------------
    b.heading(1, "1.3. So sánh NestJS với Node.js và với các framework khác")

    b.heading(2, "1.3.1. Phân biệt Node.js và NestJS")
    b.body(
        "Node.js là nền tảng chạy JavaScript phía máy chủ, còn NestJS là framework xây dựng bên trên nền tảng đó. "
        "Sự khác biệt cốt lõi được thể hiện trong bảng 1.2."
    )
    b.caption("Bảng 1.2. So sánh Node.js và NestJS")
    b.table(
        [
            ["Tiêu chí", "Node.js", "NestJS"],
            ["Bản chất", "Nền tảng chạy JavaScript phía máy chủ (runtime)", "Framework phát triển web và API dựa trên Node.js"],
            ["Mục đích", "Chạy mã JavaScript ngoài trình duyệt", "Xây dựng ứng dụng phía máy chủ theo kiến trúc hiện đại"],
            ["Cấp độ", "Nền tảng cơ bản được dùng trực tiếp", "Framework cấp cao xây trên nền Node.js"],
            ["Ngôn ngữ chính", "JavaScript (có thể dùng TypeScript)", "TypeScript (vẫn hỗ trợ JavaScript)"],
            ["Kiến trúc", "Không áp đặt kiến trúc cụ thể", "Kiến trúc module, lấy cảm hứng từ Angular"],
            ["MVC/Modular", "Không có sẵn, phải tự tổ chức", "Có sẵn Module, Controller, Service rõ ràng"],
            ["Tích hợp", "Tự tích hợp thư viện như Express, Socket.io", "Hỗ trợ sẵn Express, Fastify, GraphQL, WebSocket"],
            ["Khả năng mở rộng", "Tuỳ thuộc cách tổ chức của lập trình viên", "Thiết kế sẵn theo mô hình scale, phù hợp dự án lớn"],
            ["Bảo mật", "Phụ thuộc hoàn toàn vào lập trình viên", "Cung cấp sẵn các cơ chế hỗ trợ bảo mật (Guard, Pipe…)"],
            ["Độ khó ban đầu", "Trung bình, cần hiểu JS và cơ chế async", "Khó hơn nếu chưa quen TypeScript và mô hình module"],
        ],
        size_pt=11,
    )

    b.heading(2, "1.3.2. So sánh với một số framework phổ biến khác")
    b.body(
        "Bảng 1.3 đặt NestJS cạnh các framework phổ biến khác để thấy rõ vị trí của framework trong hệ sinh thái "
        "phát triển web phía máy chủ."
    )
    b.caption("Bảng 1.3. So sánh NestJS với một số framework phía máy chủ phổ biến")
    b.table(
        [
            ["Framework", "Ngôn ngữ", "Điểm mạnh chính", "Hạn chế chính"],
            ["Express", "JavaScript/TypeScript", "Nhỏ, nhẹ, tối giản, cộng đồng lớn nhất", "Không có kiến trúc chuẩn, dự án lớn dễ rối"],
            ["Fastify", "JavaScript/TypeScript", "Hiệu năng cao, hỗ trợ JSON Schema", "Tài liệu/tiện ích phong phú bằng Express"],
            ["Koa", "JavaScript", "Hiện đại, dùng async/await gọn hơn", "Hệ sinh thái nhỏ hơn Express"],
            ["NestJS", "TypeScript", "Kiến trúc chuẩn, DI, tích hợp sẵn đa dạng", "Nặng hơn, cần thời gian học"],
            ["Spring Boot", "Java", "Trưởng thành, phổ biến nhất trong doanh nghiệp", "Cần Java, khởi động chậm, cấu hình dài"],
            ["Laravel", "PHP", "Toàn diện, dễ học", "Hiệu năng thấp hơn các nền tảng Node.js"],
            ["Django", "Python", "Mô hình MVT, admin sẵn có", "Xử lý đồng thời kém hơn Node.js"],
            ["ASP.NET Core", "C#", "Hiệu năng cao, hệ sinh thái Microsoft mạnh", "Chỉ chạy tốt nhất trên Windows/.NET"],
        ],
        size_pt=10.5,
    )
    b.body(
        "Như vậy, NestJS kế thừa sự linh hoạt của Node.js và bổ sung tư duy kiến trúc của Spring Boot, Angular; đây "
        "là lý do framework được chọn cho các hệ thống thương mại điện tử, quản trị doanh nghiệp, IoT, API công khai…"
    )

    # ---------------- 1.4 ----------------
    b.heading(1, "1.4. Kiến trúc và các thành phần cốt lõi của NestJS")

    b.heading(2, "1.4.1. Kiến trúc tổng thể")
    b.body(
        "NestJS tuân theo **kiến trúc modular** kết hợp mô hình MVC (Model–View–Controller): ứng dụng chia thành "
        "các module nhỏ, mỗi module đảm nhận một nhóm chức năng theo tư duy **Separation of Concerns** – tách biệt "
        "trách nhiệm giữa các tầng."
    )
    b.body(
        "Bên dưới các module là tầng HTTP adapter (mặc định là Express, có thể thay bằng Fastify hoặc Node "
        "adapter), nhờ đó cùng một mã nguồn có thể chạy trên nhiều nền tảng mà không phải sửa logic nghiệp vụ. "
        "Hình 1.1 mô tả kiến trúc tổng thể và vị trí các thành phần trong luồng xử lý một yêu cầu."
    )
    b.image(FIG_DIR / "hinh_1_1.png", width_cm=15.5, max_height_cm=20.0,
            caption="Hình 1.1. Kiến trúc ứng dụng NestJS và các tầng xử lý")

    b.heading(2, "1.4.2. Các thành phần cốt lõi")
    b.body(
        "Một dự án NestJS được cấu thành từ các thành phần dưới đây; hiểu rõ vai trò từng thành phần là điều kiện "
        "cần để thiết kế đúng kiến trúc ứng dụng."
    )
    b.caption("Bảng 1.4. Vai trò của các thành phần cốt lõi trong NestJS")
    b.table(
        [
            ["Thành phần", "Vai trò", "Decorator / Ký hiệu"],
            ["Module", "Tập hợp các thành phần liên quan theo chức năng; chia ứng dụng thành các khối độc lập", "@Module()"],
            ["Controller", "Tiếp nhận request từ client, định tuyến, gọi service xử lý và trả response", "@Controller()"],
            ["Service", "Xử lý logic nghiệp vụ chính, thường được controller gọi", "@Injectable()"],
            ["Provider", "Thành phần do Nest quản lý qua DI, bao gồm Service, Repository, Guard…", "providers: [...]"],
            ["Entity/Model", "Định nghĩa cấu trúc dữ liệu (thường dùng với TypeORM, Prisma, Mongoose)", "@Entity()"],
            ["Guard", "Bảo vệ route, kiểm tra quyền truy cập trước khi xử lý", "@UseGuards()"],
            ["Pipe", "Kiểm tra hoặc chuyển đổi dữ liệu đầu vào", "@Injectable()"],
            ["Interceptor", "Can thiệp vào quá trình xử lý (logging, biến đổi response, cache…)", "@UseInterceptors()"],
            ["Middleware", "Xử lý logic trung gian trước khi request đến controller", "NestMiddleware"],
            ["Exception Filter", "Bắt và định dạng lỗi trả về client", "@Catch()"],
        ],
        size_pt=10.5,
    )

    b.heading(2, "1.4.3. Cấu trúc thư mục chuẩn của một dự án")
    b.body("Sau khi khởi tạo dự án bằng Nest CLI, cấu trúc thư mục cơ bản được tạo ra như sau:")
    b.code_block(
        "src/\n"
        "├── app.controller.ts      // Controller mẫu có một route\n"
        "├── app.controller.spec.ts // Unit test cho controller\n"
        "├── app.module.ts          // Module gốc của ứng dụng\n"
        "├── app.service.ts         // Service mẫu có một phương thức\n"
        "└── main.ts                // Điểm khởi động, tạo ứng dụng bằng NestFactory",
        size_pt=10,
    )
    b.body(
        "Trong đó **src/main.ts** là điểm khởi động và lắng nghe cổng HTTP, **src/app.module.ts** là module gốc "
        "import các module con, **app.controller.ts** định nghĩa endpoint còn **app.service.ts** chứa logic "
        "nghiệp vụ. Mã nguồn tối thiểu của main.ts như sau:"
    )
    b.code_block(
        "import { NestFactory } from '@nestjs/core';\n"
        "import { AppModule } from './app.module';\n"
        "\n"
        "async function bootstrap() {\n"
        "  const app = await NestFactory.create(AppModule);\n"
        "  await app.listen(process.env.PORT ?? 3000);\n"
        "}\n"
        "bootstrap();",
        size_pt=10,
    )

    b.heading(2, "1.4.4. Module – khối xây dựng cơ bản")
    b.body(
        "Module là đơn vị tổ chức quan trọng nhất của NestJS: một lớp gắn decorator @Module() với bốn thuộc tính "
        "**providers**, **controllers**, **imports** và **exports**. Nest CLI sinh module tự động bằng lệnh "
        "`nest generate module modules/user` và cập nhật vào app.module.ts."
    )

    b.heading(2, "1.4.5. Controller và Routing")
    b.body(
        "Controller tiếp nhận yêu cầu từ client, điều hướng đến service xử lý nghiệp vụ rồi trả kết quả. Routing là "
        "cơ chế ánh xạ giữa URL và phương thức xử lý tương ứng. NestJS có decorator cho từng phương thức HTTP: "
        "@Get() (lấy dữ liệu), @Post() (thêm mới), @Put() (cập nhật toàn bộ), @Patch() (cập nhật một phần), "
        "@Delete()."
    )
    b.body(
        "Tham số được truyền qua route động (/user/:id) với @Param(), qua query (/user?keyword=hihi) với @Query() "
        "và qua body của yêu cầu POST với @Body(). Controller chỉ nên chứa logic điều phối, không viết logic "
        "nghiệp vụ."
    )

    b.heading(2, "1.4.6. Service và Dependency Injection")
    b.body(
        "Service chứa logic nghiệp vụ, làm việc với cơ sở dữ liệu, repository hoặc API khác, được đánh dấu bằng "
        "@Injectable() và chỉ trả dữ liệu cho controller nên có thể tái sử dụng ở nhiều controller."
    )
    b.body(
        "**Dependency Injection (DI)** là kỹ thuật mà một lớp nhận phụ thuộc từ bên ngoài thay vì tự khởi tạo; "
        "NestJS quản lý phụ thuộc qua **IoC Container** (Inversion of Control). DI giúp giảm sự phụ thuộc giữa các "
        "lớp, dễ mở rộng và dễ kiểm thử. Ví dụ UserService cần dùng DatabaseService chỉ cần khai báo trong hàm khởi "
        "tạo:"
    )
    b.code_block(
        "@Injectable()\n"
        "export class UserService {\n"
        "  constructor(private readonly databaseService: DatabaseService) {}\n"
        "}",
        size_pt=10,
    )
    b.body(
        "NestJS tự tiêm instance DatabaseService khi tạo UserService, với điều kiện thành phần đó có trong "
        "providers của module."
    )

    b.heading(2, "1.4.7. Middleware, Guard, Pipe, Interceptor và Exception Filter")
    b.body(
        "Đây là các thành phần xử lý trung gian giúp tách biệt các mối quan tâm cắt ngang (cross-cutting concerns) "
        "như xác thực, ghi log hay kiểm tra dữ liệu khỏi logic nghiệp vụ:"
    )
    for item in [
        "**Middleware**: hàm chạy trước khi yêu cầu đến controller, có chữ ký use(req, res, next). Middleware "
        "dùng để ghi log, kiểm tra xác thực sơ bộ, kiểm soát quyền truy cập hoặc sửa đổi request/response. Bắt buộc "
        "phải gọi next() để chuyển tiếp yêu cầu, nếu không yêu cầu sẽ bị treo. Middleware có thể áp dụng toàn cục "
        "hoặc theo module/route.",
        "**Guard**: quyết định yêu cầu có được phép đi tiếp hay không thông qua phương thức canActivate() trả về "
        "true/false. Guard thường được dùng để bảo vệ route bằng Passport và JWT.",
        "**Pipe**: chuyển đổi và/hoặc kiểm tra dữ liệu đầu vào trước khi vào controller, ví dụ ValidationPipe kết "
        "hợp với class-validator để kiểm tra DTO.",
        "**Interceptor**: can thiệp vào quá trình xử lý trước và sau khi controller chạy, dùng cho logging, biến "
        "đổi dữ liệu trả về, đo thời gian xử lý, cache…",
        "**Exception Filter**: bắt các ngoại lệ chưa được xử lý và định dạng lại nội dung trả về theo JSON thống "
        "nhất (@Catch(HttpException)).",
    ]:
        b.list_item(item, indent_cm=0.9, hanging_cm=0.5)

    # ---------------- 1.5 ----------------
    b.heading(1, "1.5. Vòng đời xử lý một yêu cầu HTTP trong NestJS")
    b.body("Khi client gửi một yêu cầu HTTP, NestJS xử lý theo trình tự sau:")
    for item in [
        "**Client** gửi request đến HTTP server (Express/Fastify/Node adapter).",
        "**Middleware**: chạy trước tiên, xử lý các tác vụ chung như CORS, ghi log, phân tích body.",
        "**Guards**: kiểm tra quyền truy cập, chưa xử lý business logic.",
        "**Interceptors (trước)**: mã chạy trước khi gọi controller.",
        "**Pipes**: chuyển đổi và kiểm tra dữ liệu đầu vào (param, query, body).",
        "**Controller và Service**: thực thi logic nghiệp vụ; service thao tác với repository/cơ sở dữ liệu.",
        "**Interceptors (sau)**: biến đổi dữ liệu trả về trước khi gửi đi.",
        "**Exception Filters**: nếu có ngoại lệ phát sinh ở bất kỳ bước nào, filter định dạng lại và trả về lỗi "
        "(ví dụ 400, 401, 404, 500).",
        "**Response**: trả về client dưới dạng JSON kèm mã trạng thái phù hợp.",
    ]:
        b.list_item(item, indent_cm=0.9, hanging_cm=0.5)

    b.body(
        "Vòng đời này cho phép đặt đúng loại xử lý vào đúng vị trí: kiểm tra dữ liệu ở Pipe, phân quyền ở Guard, ghi "
        "log ở Middleware/Interceptor, xử lý lỗi ở Exception Filter; nhờ đó logic nghiệp vụ trong Service được giữ "
        "gọn."
    )
    b.image(FIG_DIR / "hinh_1_2.png", width_cm=15.5, max_height_cm=20.0,
            caption="Hình 1.2. Vòng đời xử lý một yêu cầu HTTP trong NestJS")

    # ---------------- 1.6 ----------------
    b.heading(1, "1.6. Các công cụ hỗ trợ lập trình NestJS")
    b.body(
        "Ngoài bản thân framework, đồ án sử dụng một bộ công cụ hỗ trợ từ khâu cài đặt môi trường, soạn thảo mã "
        "nguồn, quản lý phiên bản đến kiểm thử API. Bảng 1.5 tổng hợp các công cụ chính và vai trò của chúng."
    )
    b.caption("Bảng 1.5. Các công cụ hỗ trợ lập trình NestJS")
    b.table(
        [
            ["Nhóm", "Công cụ", "Vai trò trong đồ án"],
            ["Môi trường chạy", "Node.js (bản LTS)", "Nền tảng chạy JavaScript phía máy chủ; NestJS yêu cầu Node.js 20.19+ trở lên"],
            ["Trình soạn thảo", "Visual Studio Code", "IDE nhẹ, hỗ trợ TypeScript mạnh, nhiều extension cho NestJS"],
            ["Dòng lệnh Nest", "Nest CLI (@nestjs/cli)", "Khởi tạo dự án và sinh module, controller, service, middleware…"],
            ["Quản lý mã nguồn", "Git, GitHub", "Theo dõi thay đổi, quản lý phiên bản, cộng tác nhóm"],
            ["Quản lý gói", "npm (hoặc yarn, pnpm)", "Cài đặt thư viện, quản lý phụ thuộc qua package.json"],
            ["Biên dịch/máy chủ dev", "ts-node, tsconfig, nest start --watch", "Biên dịch TypeScript, tự động khởi động lại khi sửa mã"],
            ["Kiểm thử API", "Postman / Thunder Client", "Gửi request, kiểm tra kết quả API trước khi xây dựng giao diện"],
            ["Cơ sở dữ liệu", "MySQL (XAMPP), MongoDB, MongoDB Compass", "Lưu trữ dữ liệu; XAMPP cung cấp sẵn Apache, MySQL và phpMyAdmin"],
            ["Truy cập dữ liệu", "TypeORM + driver (mysql2, mongodb)", "Ánh xạ entity, thao tác CRUD qua Repository"],
            ["Kiểm tra dữ liệu", "class-validator, class-transformer", "Ràng buộc và biến đổi dữ liệu đầu vào"],
            ["Cấu hình", "@nestjs/config, dotenv", "Quản lý biến môi trường, tách cấu hình khỏi mã nguồn"],
            ["Xác thực", "@nestjs/jwt, @nestjs/passport, passport-jwt, bcrypt", "Cấp, kiểm tra JWT, xác thực theo Passport, băm mật khẩu"],
            ["Ghi nhật ký", "Logger tích hợp, winston, nest-winston", "Ghi log ra console và ra tệp (combined.log, error.log)"],
            ["Truy vấn dữ liệu", "@nestjs/graphql, @nestjs/apollo, graphql", "Xây dựng GraphQL API theo hướng code-first"],
            ["Tài liệu API", "@nestjs/swagger", "Sinh tài liệu OpenAPI/Swagger tự động từ decorator"],
        ],
        size_pt=10.5,
    )

    b.heading(2, "1.6.1. Node.js và Nest CLI")
    b.body(
        "Nest CLI được cài toàn cục bằng lệnh `npm install -g @nestjs/cli`, giúp khởi tạo dự án (`nest new`) và "
        "sinh tự động các thành phần (`nest generate module/service/controller/middleware/resource`). Trong quá "
        "trình phát triển, lệnh `npm run start:dev` tự động biên dịch lại và khởi động lại ứng dụng mỗi khi tệp mã "
        "nguồn thay đổi."
    )

    b.heading(2, "1.6.2. Visual Studio Code và các extension")
    b.body(
        "Visual Studio Code là trình soạn thảo miễn phí, nhẹ, hỗ trợ TypeScript mạnh và có nhiều extension. Các "
        "extension hữu ích khi lập trình NestJS gồm: **NestJS Snippets**, **JavaScript and TypeScript Nightly**, "
        "**Prettier** (định dạng mã tự động), **ESLint** (phát hiện lỗi tiềm ẩn) và **REST Client** (thử API ngay "
        "trong editor)."
    )

    b.heading(2, "1.6.3. Git, GitHub và Postman")
    b.body(
        "Git là hệ thống quản lý phiên bản phân tán (DVCS) do Linus Torvalds khởi tạo năm 2005, giúp theo dõi thay "
        "đổi mã nguồn; GitHub lưu trữ kho mã nguồn trực tuyến và hỗ trợ cộng tác nhóm. Postman gửi các yêu cầu HTTP "
        "(GET, POST, PUT, PATCH, DELETE) và kiểm tra mã trạng thái, nội dung trả về; với API cần xác thực, Postman "
        "hỗ trợ cấu hình Bearer Token."
    )

    b.heading(2, "1.6.4. Cơ sở dữ liệu và công cụ quản trị")
    b.body(
        "Đồ án dùng MySQL/MariaDB (cài kèm XAMPP, quản trị bằng phpMyAdmin) hoặc MongoDB (quản trị bằng MongoDB "
        "Compass). XAMPP chỉ cần một lần cài đặt đã có sẵn Apache, MySQL/MariaDB và phpMyAdmin, rất tiện cho môi "
        "trường học tập."
    )

    # ---------------- 1.7 ----------------
    b.heading(1, "1.7. Các thư viện và giải pháp kỹ thuật thường dùng trong đồ án")
    b.body(
        "NestJS không kèm sẵn các chức năng như ánh xạ cơ sở dữ liệu hay xác thực mà dùng thư viện chuyên dụng theo "
        "cơ chế module. Mục này tóm tắt các thư viện được dùng xuyên suốt đồ án."
    )

    b.heading(2, "1.7.1. TypeORM – truy cập cơ sở dữ liệu")
    b.body(
        "TypeORM là ORM (Object-Relational Mapping) cho phép thao tác cơ sở dữ liệu qua lớp và đối tượng thay vì "
        "viết SQL; hỗ trợ PostgreSQL, MySQL, SQLite, SQL Server, MongoDB… Trong NestJS, TypeORM được tích hợp qua "
        "@nestjs/typeorm:"
    )
    for item in [
        "**Entity**: lớp đại diện cho một bảng (collection), mỗi thuộc tính là một cột; là cầu nối giữa ứng dụng và "
        "cơ sở dữ liệu, cho phép thao tác bảng qua các phương thức find, save, update, delete.",
        "**Repository**: nơi thực hiện các thao tác CRUD cho một entity, được tiêm bằng @InjectRepository().",
        "**Kết nối**: cấu hình trong app.module.ts qua TypeOrmModule.forRoot(), từng entity đăng ký bằng "
        "forFeature() tại module chứa nó.",
    ]:
        b.list_item(item, indent_cm=0.9, hanging_cm=0.5)
    b.body(
        "Trên nền tảng đó, đồ án xây dựng API CRUD theo kiến trúc **REST** (Representational State Transfer): tài "
        "nguyên mô tả bằng URL, dùng đúng phương thức HTTP (GET, POST, PUT/PATCH, DELETE) và mã trạng thái phù hợp. "
        "Nest CLI sinh nhanh bộ khung với `nest generate resource <tên>`, sau đó bổ sung entity, service và "
        "controller."
    )

    b.heading(2, "1.7.2. Xác thực và bảo mật API")
    b.body(
        "**Authentication** (xác thực) là quá trình xác minh danh tính người dùng trước khi cấp quyền truy cập. "
        "**JWT** (JSON Web Token) là tiêu chuẩn mở truyền thông tin an toàn dưới dạng token, gồm ba phần "
        "<Header>.<Payload>.<Signature>: Header chứa thuật toán ký (HS256), Payload chứa dữ liệu người dùng "
        "(username, role, thời điểm cấp – iat…), Signature là kết quả mã hóa Header và Payload bằng khóa bí mật."
    )
    b.body("Cơ chế hoạt động của xác thực bằng JWT gồm các bước sau:")
    for item in [
        "Người dùng gửi yêu cầu đăng nhập (email/tên đăng nhập và mật khẩu).",
        "Server kiểm tra thông tin; nếu hợp lệ thì tạo JWT.",
        "JWT được gửi về client (thường lưu ở localStorage hoặc cookie).",
        "Trong mỗi lần gọi API sau đó, client gửi JWT trong header Authorization.",
        "Server kiểm tra JWT; nếu hợp lệ thì cho phép truy cập tài nguyên.",
    ]:
        b.list_item(item, indent_cm=0.9, hanging_cm=0.5)
    b.body(
        "Trong NestJS, phần xác thực được hiện thực bằng bộ thư viện **@nestjs/passport** với LocalStrategy (kiểm "
        "tra tên đăng nhập/mật khẩu) và JwtStrategy (kiểm tra token), kết hợp **bcrypt** để băm mật khẩu. Ở tầng "
        "ứng dụng còn có **CORS**, **Helmet** (đặt header bảo mật) và **@nestjs/throttler** giới hạn số yêu cầu để "
        "chống dò mật khẩu (brute force)."
    )
    b.body(
        "**Refresh Token** là cơ chế cấp lại phiên làm việc: client gọi `/auth/refresh-token` để xin Access Token "
        "mới. Refresh Token lưu trong cơ sở dữ liệu cần được mã hóa; nếu không hợp lệ, người dùng phải đăng nhập "
        "lại."
    )

    b.heading(2, "1.7.3. Cấu hình, xử lý lỗi và ghi nhật ký")
    b.body(
        "Biến môi trường được quản lý bằng **@nestjs/config** với `ConfigModule.forRoot({ isGlobal: true })`, đọc "
        "từ tệp `.env` và cho phép truy cập qua ConfigService hoặc process.env; tệp .env phải được thêm vào "
        ".gitignore để không bị đẩy lên kho mã nguồn."
    )
    b.body(
        "NestJS cung cấp sẵn các lớp lỗi chuẩn như **BadRequestException**, **UnauthorizedException**, "
        "**ForbiddenException**, **NotFoundException** (404)… và cho phép tạo exception filter riêng bằng "
        "@Catch(HttpException). Bộ **Logger** tích hợp có các mức log, error, warn, debug, verbose; khi cần ghi "
        "log ra tệp có thể dùng **winston** qua gói nest-winston, cấu hình ghi vào thư mục logs/ với combined.log "
        "và error.log."
    )

    b.heading(2, "1.7.4. GraphQL và tài liệu API")
    b.body(
        "Với GraphQL, NestJS tích hợp **@nestjs/graphql** và Apollo Server theo hai hướng: **code-first** (viết "
        "decorator trên lớp TypeScript rồi sinh schema .gql) và **schema-first** (viết schema thủ công rồi ánh xạ "
        "ngược vào mã). Với REST API, **@nestjs/swagger** sinh tài liệu OpenAPI từ decorator và cung cấp giao diện "
        "Swagger UI để thử nghiệm."
    )

    # ---------------- 1.8 ----------------
    b.heading(1, "1.8. So sánh mức độ phổ biến và hiệu năng")
    b.body(
        "Số liệu từ npm và GitHub là căn cứ khách quan để đánh giá mức độ phổ biến của framework và các thư viện đi "
        "kèm. Bảng 1.6 tổng hợp số liệu ghi nhận ngày 24/11/2026."
    )
    b.caption("Bảng 1.6. So sánh mức độ phổ biến trên GitHub và npm (số liệu ngày 24/11/2026)")
    b.table(
        [
            ["Dự án", "Vai trò", "Star (GitHub)", "Tải/npm (tuần)"],
            ["nestjs/nest", "Framework NestJS", "77.100+", "25,3 triệu (@nestjs/core)"],
            ["expressjs/express", "Thư viện HTTP nền", "69.700+", "209,6 triệu"],
            ["fastify/fastify", "Thư viện HTTP hiệu năng cao", "37.500+", "—"],
            ["typeorm/typeorm", "ORM cho SQL", "36.700+", "7,4 triệu"],
            ["nestjs/typeorm", "Tích hợp TypeORM vào Nest", "2.200+", "4,7 triệu"],
            ["nestjs/swagger", "Tài liệu API", "1.900+", "12,3 triệu"],
            ["nestjs/config", "Biến môi trường", "600+", "12,8 triệu"],
            ["class-validator", "Kiểm tra dữ liệu DTO", "11.900+", "18,1 triệu"],
            ["microsoft/vscode", "Trình soạn thảo mã nguồn", "195.600+", "—"],
            ["git/git", "Quản lý phiên bản", "64.500+", "—"],
        ],
        size_pt=10.5,
    )
    b.body(
        "Về hiệu năng, NestJS chạy trên Node.js với mô hình đơn luồng, xử lý bất đồng bộ nên rất mạnh ở các bài toán "
        "I/O (truy vấn cơ sở dữ liệu, gọi dịch vụ ngoài). Do thêm chi phí phân giải metadata, middleware, guard, "
        "interceptor, Nest chậm hơn Express hoặc Fastify thuần một chút, nhưng mức chênh lệch không đáng kể so với "
        "thời gian xử lý nghiệp vụ. Khi cần tối ưu có thể chuyển sang adapter Fastify hoặc Node adapter mà không sửa "
        "logic nghiệp vụ."
    )
    b.body(
        "Các biện pháp tối ưu thường áp dụng gồm: bật cache (**@nestjs/cache-manager**), đánh index cho cột thường "
        "truy vấn, tránh gọi cơ sở dữ liệu trong vòng lặp và bật nén phản hồi (compression)."
    )

    # ---------------- 1.9 ----------------
    b.heading(1, "1.9. Tiềm năng và một số hạn chế khi dùng NestJS")

    b.heading(2, "1.9.1. Tiềm năng")
    b.body(
        "Với hơn 25 triệu lượt tải mỗi tuần và hệ sinh thái @nestjs/* phong phú, NestJS được dùng rộng rãi trong "
        "thương mại điện tử, hệ thống quản trị, API công khai, IoT, ứng dụng thời gian thực (WebSocket) và "
        "microservices. Với người học, đây là framework tốt để rèn luyện tư duy thiết kế phần mềm chuyên nghiệp "
        "chứ không chỉ kỹ năng viết mã."
    )

    b.heading(2, "1.9.2. Hạn chế và lưu ý")
    for item in [
        "NestJS không phải là lựa chọn tối ưu cho mọi bài toán: với API rất nhỏ hoặc cần độ trễ thấp nhất, Express "
        "thuần có thể nhẹ và nhanh hơn.",
        "Phụ thuộc vào hệ sinh thái JavaScript/TypeScript: số lượng gói phụ thuộc lớn, cần kiểm soát phiên bản và "
        "cập nhật bảo mật định kỳ (npm audit).",
        "Hiệu năng tính toán nặng cần lưu ý: Node.js không tối ưu cho tác vụ CPU-intensive; cần tách xử lý sang "
        "worker hoặc microservice.",
        "Chi phí dựng khung ban đầu: các khái niệm như DI, IoC, decorator có thể gây khó hiểu nếu chưa nắm vững "
        "TypeScript.",
        "Thay đổi giữa các phiên bản lớn có thể làm một số ví dụ, đoạn mã trên mạng không còn chạy đúng; cần đối "
        "chiếu với tài liệu chính thức theo đúng phiên bản đang dùng.",
    ]:
        b.list_item(item, indent_cm=0.9, hanging_cm=0.5)
    b.body(
        "Bộ công cụ ở Bảng 1.5 góp phần bù đắp các hạn chế trên: Nest CLI giảm công đoạn tạo tệp, TypeORM và "
        "class-validator chuẩn hoá tầng dữ liệu, Passport/JWT đảm bảo bảo mật, Winston giúp quan sát hệ thống khi "
        "vận hành."
    )

    # ---------------- 1.10 ----------------
    b.heading(1, "1.10. Kết luận chương")
    b.body(
        "Chương 1 đã trình bày nền tảng lý thuyết để hiểu và vận dụng NestJS: khái niệm, đặc điểm, ưu nhược điểm so "
        "với Node.js và các framework khác; kiến trúc và các thành phần cốt lõi (Module, Controller, Service, Guard, "
        "Pipe, Interceptor, Middleware, Exception Filter); vòng đời xử lý yêu cầu HTTP; bộ công cụ hỗ trợ lập "
        "trình; cùng các giải pháp kỹ thuật như TypeORM, validation, JWT/Passport, Refresh Token, biến môi trường, "
        "xử lý lỗi, ghi log và GraphQL."
    )
    b.body(
        "NestJS khắc phục điểm yếu cố hữu của các thư viện HTTP thuần là thiếu cấu trúc thống nhất, đồng thời kế "
        "thừa ưu thế hiệu năng của Node.js, nên phù hợp với dự án làm việc nhóm, nhiều chức năng và cần duy trì lâu "
        "dài."
    )
    b.body(
        "Những kiến thức này là cơ sở để chương tiếp theo phân tích, thiết kế và hiện thực ứng dụng trong đồ án."
    )