-- Demo staff. All demo logins use the password: password123
-- (hash below is sha256(password + pepper), pepper set in functions/_lib/auth.ts)
INSERT INTO staff (employee_code, name, email, department, approval_level, manager_id, hr_id, status) VALUES
('HR-0001','Priya Sharma','priya.sharma@rajandental.in','Administration',1,NULL,NULL,'active'),
('DR-0015','Rahul Verma','rahul.v@rajandental.in','Clinical',1,NULL,1,'active'),
('FD-0142','Arjun Mehta','arjun.m@rajandental.in','Front Desk',2,2,1,'active'),
('CL-0089','Sneha Kulkarni','sneha.k@rajandental.in','Clinical',2,2,1,'active'),
('FD-0071','Divya Nair','divya.n@rajandental.in','Front Desk',2,2,1,'active'),
('CL-0103','Kiran Shetty','kiran.s@rajandental.in','Clinical',2,2,1,'active');

INSERT INTO users (staff_id, email, password_hash, role) VALUES
(1,'priya.sharma@rajandental.in','823239f9fc5ae79c85018f1de9daf3b69212b03e904c0858ade5bfb09a660d37','admin'),
(2,'rahul.v@rajandental.in','823239f9fc5ae79c85018f1de9daf3b69212b03e904c0858ade5bfb09a660d37','staff'),
(3,'arjun.m@rajandental.in','823239f9fc5ae79c85018f1de9daf3b69212b03e904c0858ade5bfb09a660d37','staff'),
(4,'sneha.k@rajandental.in','823239f9fc5ae79c85018f1de9daf3b69212b03e904c0858ade5bfb09a660d37','staff'),
(5,'divya.n@rajandental.in','823239f9fc5ae79c85018f1de9daf3b69212b03e904c0858ade5bfb09a660d37','staff'),
(6,'kiran.s@rajandental.in','823239f9fc5ae79c85018f1de9daf3b69212b03e904c0858ade5bfb09a660d37','staff');

INSERT INTO leave_types (code, name, sort_order) VALUES
('CL','Casual Leave',1),
('CREDIT','Credit Leave',2),
('COL','Compensatory Off',3),
('SPLCL','Special Casual Leave',4),
('RH','Restricted Holiday',5),
('ML','Medical Leave',6),
('EL','Earned Leave',7),
('PL','Privilege Leave',8);

INSERT INTO leave_balances (staff_id, leave_type_code, balance) VALUES
(1,'CL',10),(1,'CREDIT',4),(1,'COL',2),(1,'SPLCL',2),(1,'RH',2),(1,'ML',10),(1,'EL',16),(1,'PL',20),
(2,'CL',10),(2,'CREDIT',4),(2,'COL',0),(2,'SPLCL',2),(2,'RH',2),(2,'ML',8),(2,'EL',14),(2,'PL',18),
(3,'CL',8.5),(3,'CREDIT',3),(3,'COL',1),(3,'SPLCL',2),(3,'RH',2),(3,'ML',6),(3,'EL',12),(3,'PL',15),
(4,'CL',6),(4,'CREDIT',0),(4,'COL',2),(4,'SPLCL',1),(4,'RH',2),(4,'ML',4),(4,'EL',9),(4,'PL',11),
(5,'CL',7),(5,'CREDIT',2),(5,'COL',1),(5,'SPLCL',0),(5,'RH',1),(5,'ML',5),(5,'EL',10),(5,'PL',9),
(6,'CL',9),(6,'CREDIT',1),(6,'COL',2),(6,'SPLCL',1),(6,'RH',2),(6,'ML',2),(6,'EL',11),(6,'PL',13);

INSERT INTO holidays (date, name, type) VALUES
('2026-12-25','Christmas Day','public'),
('2027-01-01','New Year''s Day','public'),
('2027-01-15','Pongal','restricted'),
('2027-01-26','Republic Day','public');
